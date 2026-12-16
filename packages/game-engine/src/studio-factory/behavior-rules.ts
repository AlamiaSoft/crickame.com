import type {
  BehaviorRuleActionType,
  BehaviorRuleConditionOp,
  BehaviorRuleEffect,
  BehaviorRuleNode,
  StudioSimulationEvent,
} from './types';

export const ALLOWED_BEHAVIOR_ACTION_TYPES: readonly BehaviorRuleActionType[] = [
  'add_score',
  'increment_combo',
  'reset_combo',
  'emit_cue',
  'grant_shield',
  'trigger_fever',
] as const;

const ALLOWED_OPS = new Set<BehaviorRuleConditionOp>(['lt', 'lte', 'eq', 'gte', 'gt']);
const ALLOWED_ACTIONS = new Set<BehaviorRuleActionType>(ALLOWED_BEHAVIOR_ACTION_TYPES);
const UNSAFE_SCRIPT_RE = /(?:javascript:|<\s*script|eval\s*\(|new\s+Function\s*\()/i;

function containsUnsafePayload(value: unknown): boolean {
  if (typeof value === 'string') {
    return UNSAFE_SCRIPT_RE.test(value);
  }
  if (Array.isArray(value)) {
    return value.some(containsUnsafePayload);
  }
  if (value && typeof value === 'object') {
    return Object.values(value).some(containsUnsafePayload);
  }
  return false;
}

export function validateBehaviorRules(
  rules: readonly BehaviorRuleNode[]
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (!Array.isArray(rules)) {
    return { valid: false, errors: ['behaviorRules must be an array.'] };
  }

  const seenIds = new Set<string>();
  for (let i = 0; i < rules.length; i++) {
    const rule = rules[i];
    if (!rule || typeof rule !== 'object') {
      errors.push(`behaviorRules[${i}] must be an object.`);
      continue;
    }

    const id = typeof rule.id === 'string' ? rule.id.trim() : '';
    if (!id) {
      errors.push(`behaviorRules[${i}] requires a non-empty id.`);
    } else if (seenIds.has(id)) {
      errors.push(`Duplicate behavior rule id "${id}".`);
    } else {
      seenIds.add(id);
    }

    if (typeof rule.trigger !== 'string' || !rule.trigger.trim()) {
      errors.push(`Rule "${id || i}" requires a non-empty trigger event name.`);
    } else if (containsUnsafePayload(rule.trigger)) {
      errors.push(`Rule "${id || i}" trigger contains forbidden script-like content.`);
    }

    if (rule.condition) {
      if (typeof rule.condition.metric !== 'string' || !rule.condition.metric.trim()) {
        errors.push(`Rule "${id || i}" condition requires a metric name.`);
      }
      if (!ALLOWED_OPS.has(rule.condition.op)) {
        errors.push(`Rule "${id || i}" has invalid condition operator "${String(rule.condition.op)}".`);
      }
      if (containsUnsafePayload(rule.condition.value)) {
        errors.push(`Rule "${id || i}" condition value contains forbidden script-like content.`);
      }
    }

    if (!Array.isArray(rule.actions) || rule.actions.length === 0) {
      errors.push(`Rule "${id || i}" must declare at least one action.`);
      continue;
    }

    for (let j = 0; j < rule.actions.length; j++) {
      const action = rule.actions[j];
      if (!action || !ALLOWED_ACTIONS.has(action.type)) {
        errors.push(
          `Rule "${id || i}" action[${j}] has unsupported type "${String(action?.type)}".`
        );
      }
      if (!action?.params || typeof action.params !== 'object' || containsUnsafePayload(action.params)) {
        errors.push(
          `Rule "${id || i}" action[${j}] params are invalid or contain forbidden script content.`
        );
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

function matchesCondition(
  condition: BehaviorRuleNode['condition'],
  metrics: Record<string, number | string | boolean>
): boolean {
  if (!condition) return true;
  const actual = metrics[condition.metric];
  if (actual === undefined) return false;

  if (condition.op === 'eq') {
    return actual === condition.value;
  }

  const left = Number(actual);
  const right = Number(condition.value);
  if (!Number.isFinite(left) || !Number.isFinite(right)) return false;

  switch (condition.op) {
    case 'lt':
      return left < right;
    case 'lte':
      return left <= right;
    case 'gte':
      return left >= right;
    case 'gt':
      return left > right;
    default:
      return false;
  }
}

export function evaluateBehaviorRules(
  events: readonly StudioSimulationEvent[],
  metrics: Record<string, number | string | boolean>,
  rules: readonly BehaviorRuleNode[],
  maxOpsPerTick = 32
): BehaviorRuleEffect[] {
  if (events.length === 0 || rules.length === 0) return [];

  const eventTypes = new Set(events.map((e) => e.type));
  const effects: BehaviorRuleEffect[] = [];

  for (const rule of rules) {
    if (!eventTypes.has(rule.trigger)) continue;
    if (!matchesCondition(rule.condition, metrics)) continue;

    for (const action of rule.actions) {
      if (effects.length >= maxOpsPerTick) return effects;
      effects.push({
        ruleId: rule.id,
        type: action.type,
        params: action.params,
      });
    }
  }

  return effects;
}
