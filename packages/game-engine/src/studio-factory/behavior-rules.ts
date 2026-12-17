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

export interface BehaviorRuleMetricMeta {
  id: string;
  label: string;
}

export interface BehaviorRuleOpMeta {
  op: BehaviorRuleConditionOp;
  label: string;
}

export interface BehaviorRuleActionMeta {
  type: BehaviorRuleActionType;
  label: string;
  description: string;
  defaultParams: Record<string, number | string | boolean>;
}

export interface BehaviorRuleTriggerOption {
  id: string;
  label: string;
}

export interface BehaviorRulePreset {
  idPrefix: string;
  label: string;
  summary: string;
  trigger: string;
  condition?: BehaviorRuleNode['condition'];
  actions: readonly BehaviorRuleNode['actions'][number][];
}

export const BEHAVIOR_RULE_METRICS: readonly BehaviorRuleMetricMeta[] = [
  { id: 'combo', label: 'Combo Streak' },
  { id: 'score', label: 'Current Score' },
  { id: 'barsCleared', label: 'Progress / Cleared' },
  { id: 'stage', label: 'Stage Number' },
  { id: 'shieldCount', label: 'Active Shields' },
] as const;

export const BEHAVIOR_RULE_OPS: readonly BehaviorRuleOpMeta[] = [
  { op: 'gte', label: '≥ (at least)' },
  { op: 'gt', label: '> (greater than)' },
  { op: 'eq', label: '= (equals)' },
  { op: 'lte', label: '≤ (at most)' },
  { op: 'lt', label: '< (less than)' },
] as const;

export const BEHAVIOR_RULE_ACTION_META: readonly BehaviorRuleActionMeta[] = [
  {
    type: 'add_score',
    label: 'Add Bonus Score',
    description: 'Award instant bonus points.',
    defaultParams: { points: 50 },
  },
  {
    type: 'increment_combo',
    label: 'Boost Combo (+1)',
    description: 'Increase the active combo multiplier by 1.',
    defaultParams: {},
  },
  {
    type: 'reset_combo',
    label: 'Reset Combo',
    description: 'Reset the active combo streak back to baseline.',
    defaultParams: {},
  },
  {
    type: 'grant_shield',
    label: 'Grant Shield',
    description: 'Give protective shield charges that absorb a hit or knockoff.',
    defaultParams: { count: 1 },
  },
  {
    type: 'trigger_fever',
    label: 'Trigger Fever Mode',
    description: 'Activate Fever visual/score boost for N simulation ticks.',
    defaultParams: { ticks: 180 },
  },
  {
    type: 'emit_cue',
    label: 'Emit Audio/FX Cue',
    description: 'Emit a named cue string to Audio & Juice particles.',
    defaultParams: { cue: 'perfect_spark' },
  },
] as const;

export const STUDIO_BEHAVIOR_TRIGGERS_BY_DRIVER: Record<
  string,
  readonly BehaviorRuleTriggerOption[]
> = {
  vertical_climb: [
    { id: 'rules.perfect_landing', label: 'Perfect Center Landing' },
    { id: 'actor.landed_on_platform', label: 'Landed on Bar' },
    { id: 'rules.fever_activated', label: 'Fever Activated' },
    { id: 'actor.claw_save', label: 'Edge Claw Save' },
    { id: 'progression.summit_reached', label: 'Summit Reached' },
    { id: 'actor.shield_absorbed', label: 'Shield Absorbed Hit' },
    { id: 'actor.side_knockoff', label: 'Side Knockoff' },
    { id: 'controls.jump_requested', label: 'Jump Pressed' },
    { id: 'rules.combo_reset', label: 'Combo Reset' },
  ],
  side_scroll: [
    { id: 'actor.enemy_stomped', label: 'Enemy Stomped' },
    { id: 'actor.collectible_picked', label: 'Gem Collected' },
    { id: 'actor.key_picked', label: 'Key Picked Up' },
    { id: 'world.checkpoint_reached', label: 'Checkpoint Reached' },
    { id: 'world.goal_reached', label: 'Goal Portal Reached' },
    { id: 'controls.dash_requested', label: 'Dash Used' },
    { id: 'controls.wall_jump_requested', label: 'Wall Jump' },
    { id: 'controls.air_jump_requested', label: 'Air Double-Jump' },
    { id: 'actor.hero_damaged', label: 'Hero Damaged' },
    { id: 'actor.shield_absorbed', label: 'Shield Absorbed Hit' },
  ],
  grid_puzzle: [
    { id: 'puzzle.checkpoint_linked', label: 'Numbered Waypoint Linked' },
    { id: 'puzzle.step_made', label: 'Path Step Taken' },
    { id: 'puzzle.solved', label: 'Board Solved' },
    { id: 'puzzle.hint_used', label: 'Hint Used' },
    { id: 'puzzle.dead_end', label: 'Hit Dead End' },
  ],
  orbital_slingshot: [
    { id: 'rules.perfect_landing', label: 'Bullseye Anchor Capture' },
    { id: 'actor.landed_on_platform', label: 'Captured Orbit Anchor' },
    { id: 'progression.summit_reached', label: 'Target Orbit Reached' },
    { id: 'controls.jump_requested', label: 'Slingshot Launch' },
    { id: 'actor.fell_out', label: 'Drifted / Nova Collapse' },
  ],
};

export const STUDIO_RULE_PRESETS_BY_DRIVER: Record<string, readonly BehaviorRulePreset[]> = {
  vertical_climb: [
    {
      idPrefix: 'combo-shield',
      label: 'Combo Shield',
      summary: 'When Perfect Landing & Combo ≥ 3 → Grant 1 Shield',
      trigger: 'rules.perfect_landing',
      condition: { metric: 'combo', op: 'gte', value: 3 },
      actions: [{ type: 'grant_shield', params: { count: 1 } }],
    },
    {
      idPrefix: 'claw-bonus',
      label: 'Clutch Claw Bonus',
      summary: 'When Edge Claw Save → +75 Score & Boost Combo',
      trigger: 'actor.claw_save',
      actions: [
        { type: 'add_score', params: { points: 75 } },
        { type: 'increment_combo', params: {} },
      ],
    },
    {
      idPrefix: 'fever-rush',
      label: 'Perfect Fever Rush',
      summary: 'When Perfect Landing & Combo ≥ 4 → Trigger Fever (180t)',
      trigger: 'rules.perfect_landing',
      condition: { metric: 'combo', op: 'gte', value: 4 },
      actions: [{ type: 'trigger_fever', params: { ticks: 180 } }],
    },
  ],
  side_scroll: [
    {
      idPrefix: 'stomp-fever',
      label: 'Stomp Fever',
      summary: 'When Enemy Stomped & Combo ≥ 2 → Trigger Fever + 80 pts',
      trigger: 'actor.enemy_stomped',
      condition: { metric: 'combo', op: 'gte', value: 2 },
      actions: [
        { type: 'trigger_fever', params: { ticks: 180 } },
        { type: 'add_score', params: { points: 80 } },
      ],
    },
    {
      idPrefix: 'checkpoint-shield',
      label: 'Checkpoint Shield',
      summary: 'When Checkpoint Reached → Grant 1 Shield',
      trigger: 'world.checkpoint_reached',
      actions: [{ type: 'grant_shield', params: { count: 1 } }],
    },
    {
      idPrefix: 'gem-combo',
      label: 'Gem Combo Streak',
      summary: 'When Gem Collected → +25 Score & Boost Combo',
      trigger: 'actor.collectible_picked',
      actions: [
        { type: 'add_score', params: { points: 25 } },
        { type: 'increment_combo', params: {} },
      ],
    },
  ],
  grid_puzzle: [
    {
      idPrefix: 'waypoint-surge',
      label: 'Waypoint Surge',
      summary: 'When Waypoint Linked → +40 Score & Boost Combo',
      trigger: 'puzzle.checkpoint_linked',
      actions: [
        { type: 'add_score', params: { points: 40 } },
        { type: 'increment_combo', params: {} },
      ],
    },
    {
      idPrefix: 'hint-penalty',
      label: 'Strict Hint Penalty',
      summary: 'When Hint Used → Reset Combo',
      trigger: 'puzzle.hint_used',
      actions: [{ type: 'reset_combo', params: {} }],
    },
    {
      idPrefix: 'solve-fever',
      label: 'Clean Solve Fever',
      summary: 'When Board Solved & Combo ≥ 2 → Trigger Fever + 200 pts',
      trigger: 'puzzle.solved',
      condition: { metric: 'combo', op: 'gte', value: 2 },
      actions: [
        { type: 'trigger_fever', params: { ticks: 150 } },
        { type: 'add_score', params: { points: 200 } },
      ],
    },
  ],
  orbital_slingshot: [
    {
      idPrefix: 'bullseye-fever',
      label: 'Bullseye Fever',
      summary: 'When Bullseye Capture & Combo ≥ 2 → +60 Score & Fever',
      trigger: 'rules.perfect_landing',
      condition: { metric: 'combo', op: 'gte', value: 2 },
      actions: [
        { type: 'add_score', params: { points: 60 } },
        { type: 'trigger_fever', params: { ticks: 150 } },
      ],
    },
    {
      idPrefix: 'orbit-shield',
      label: 'Orbit Chain Shield',
      summary: 'When Captured Orbit & Combo ≥ 4 → Grant 1 Shield',
      trigger: 'actor.landed_on_platform',
      condition: { metric: 'combo', op: 'gte', value: 4 },
      actions: [{ type: 'grant_shield', params: { count: 1 } }],
    },
  ],
};

export function getBehaviorTriggerOptionsForDriver(
  driverId: string,
  existingRules?: readonly BehaviorRuleNode[]
): BehaviorRuleTriggerOption[] {
  const base = STUDIO_BEHAVIOR_TRIGGERS_BY_DRIVER[driverId] ??
    STUDIO_BEHAVIOR_TRIGGERS_BY_DRIVER.vertical_climb ?? [];
  const seen = new Set<string>(base.map((t) => t.id));
  const merged: BehaviorRuleTriggerOption[] = [...base];
  for (const rule of existingRules ?? []) {
    const trig = typeof rule.trigger === 'string' ? rule.trigger.trim() : '';
    if (trig && !seen.has(trig)) {
      seen.add(trig);
      merged.push({ id: trig, label: `${trig} (custom)` });
    }
  }
  return merged;
}

export function getBehaviorRulePresetsForDriver(
  driverId: string
): readonly BehaviorRulePreset[] {
  return (
    STUDIO_RULE_PRESETS_BY_DRIVER[driverId] ??
    STUDIO_RULE_PRESETS_BY_DRIVER.vertical_climb ??
    []
  );
}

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
