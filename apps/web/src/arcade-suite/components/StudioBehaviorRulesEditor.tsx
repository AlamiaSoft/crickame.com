import { Copy, Plus, ShieldAlert, Sparkles, Trash2, Zap } from 'lucide-react';
import {
  BEHAVIOR_RULE_ACTION_META,
  BEHAVIOR_RULE_METRICS,
  BEHAVIOR_RULE_OPS,
  getBehaviorRulePresetsForDriver,
  getBehaviorTriggerOptionsForDriver,
  validateBehaviorRules,
  type BehaviorRuleAction,
  type BehaviorRuleActionType,
  type BehaviorRuleConditionOp,
  type BehaviorRuleNode,
  type BehaviorRulePreset,
} from '@crickiq/game-engine';

export interface StudioBehaviorRulesEditorProps {
  driverId: string;
  rules: BehaviorRuleNode[];
  onChange: (nextRules: BehaviorRuleNode[]) => void;
}

function createUniqueRuleId(prefix: string, existing: readonly BehaviorRuleNode[]): string {
  const used = new Set(existing.map((r) => r.id));
  const cleanPrefix = prefix
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'rule';
  let idx = 1;
  while (used.has(`${cleanPrefix}-${idx}`)) {
    idx += 1;
  }
  return `${cleanPrefix}-${idx}`;
}

function getActionMeta(type: BehaviorRuleActionType) {
  return (
    BEHAVIOR_RULE_ACTION_META.find((m) => m.type === type) ?? BEHAVIOR_RULE_ACTION_META[0]!
  );
}

export function StudioBehaviorRulesEditor({
  driverId,
  rules,
  onChange,
}: StudioBehaviorRulesEditorProps) {
  const triggerOptions = getBehaviorTriggerOptionsForDriver(driverId, rules);
  const presets = getBehaviorRulePresetsForDriver(driverId);
  const validation = validateBehaviorRules(rules);

  const handleAddBlankRule = () => {
    const defaultTrigger = triggerOptions[0]?.id ?? 'rules.perfect_landing';
    const nextRule: BehaviorRuleNode = {
      id: createUniqueRuleId('custom-rule', rules),
      trigger: defaultTrigger,
      actions: [{ type: 'add_score', params: { points: 50 } }],
    };
    onChange([...rules, nextRule]);
  };

  const handleApplyPreset = (preset: BehaviorRulePreset) => {
    const nextRule: BehaviorRuleNode = {
      id: createUniqueRuleId(preset.idPrefix, rules),
      trigger: preset.trigger,
      ...(preset.condition ? { condition: { ...preset.condition } } : {}),
      actions: preset.actions.map((a) => ({
        type: a.type,
        params: { ...a.params },
      })),
    };
    onChange([...rules, nextRule]);
  };

  const updateRuleAt = (idx: number, patch: Partial<BehaviorRuleNode>) => {
    onChange(rules.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  const duplicateRuleAt = (idx: number) => {
    const src = rules[idx];
    if (!src) return;
    const copy: BehaviorRuleNode = {
      id: createUniqueRuleId(`${src.id}-copy`, rules),
      trigger: src.trigger,
      ...(src.condition ? { condition: { ...src.condition } } : {}),
      actions: src.actions.map((a) => ({ type: a.type, params: { ...a.params } })),
    };
    const next = [...rules];
    next.splice(idx + 1, 0, copy);
    onChange(next);
  };

  const deleteRuleAt = (idx: number) => {
    onChange(rules.filter((_, i) => i !== idx));
  };

  const toggleGuard = (idx: number, enabled: boolean) => {
    const rule = rules[idx];
    if (!rule) return;
    if (enabled) {
      updateRuleAt(idx, {
        condition: rule.condition ?? { metric: 'combo', op: 'gte', value: 2 },
      });
    } else {
      const { condition: _removed, ...rest } = rule;
      onChange(rules.map((r, i) => (i === idx ? rest : r)));
    }
  };

  const updateActionAt = (
    ruleIdx: number,
    actionIdx: number,
    nextAction: BehaviorRuleAction
  ) => {
    const rule = rules[ruleIdx];
    if (!rule) return;
    const nextActions = rule.actions.map((a, j) => (j === actionIdx ? nextAction : a));
    updateRuleAt(ruleIdx, { actions: nextActions });
  };

  const addActionToRule = (ruleIdx: number) => {
    const rule = rules[ruleIdx];
    if (!rule || rule.actions.length >= 4) return;
    const nextActions: BehaviorRuleAction[] = [
      ...rule.actions,
      { type: 'emit_cue', params: { cue: 'bonus_cue' } },
    ];
    updateRuleAt(ruleIdx, { actions: nextActions });
  };

  const removeActionFromRule = (ruleIdx: number, actionIdx: number) => {
    const rule = rules[ruleIdx];
    if (!rule || rule.actions.length <= 1) return;
    updateRuleAt(ruleIdx, {
      actions: rule.actions.filter((_, j) => j !== actionIdx),
    });
  };

  return (
    <div className="space-y-3 max-h-[46dvh] overflow-y-auto pr-1">
      {/* Header + Add */}
      <div className="rounded-2xl bg-slate-900/75 border border-white/10 p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-extrabold text-white inline-flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-amber-300" />
              When → Guard → Do Gameplay Rules ({rules.length})
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              React to simulation events with bonus score, shields, fever bursts, or combo changes — zero code required.
            </p>
          </div>
          <button
            type="button"
            onClick={handleAddBlankRule}
            className="px-3 py-1.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-extrabold text-xs inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Rule
          </button>
        </div>

        {/* One-click starter presets */}
        {presets.length > 0 && (
          <div className="pt-1 border-t border-white/10">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
              Quick Add Presets
            </div>
            <div className="flex flex-wrap gap-1.5">
              {presets.map((preset) => (
                <button
                  key={preset.idPrefix}
                  type="button"
                  title={preset.summary}
                  onClick={() => handleApplyPreset(preset)}
                  className="px-2.5 py-1 rounded-lg bg-slate-950/80 hover:bg-slate-800 border border-cyan-400/25 text-[11px] font-bold text-cyan-200 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Sparkles className="w-3 h-3 text-amber-300" />
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Live Validation Errors */}
      {!validation.valid && (
        <div className="rounded-2xl bg-rose-500/15 border border-rose-400/40 p-3 text-xs text-rose-200 space-y-1">
          <div className="font-extrabold inline-flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5" />
            Rule Validation Issues
          </div>
          <ul className="list-disc pl-4 space-y-0.5 text-[11px]">
            {validation.errors.map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Empty State */}
      {rules.length === 0 ? (
        <div className="rounded-2xl bg-slate-900/50 border border-dashed border-white/15 p-5 text-center space-y-1.5">
          <div className="text-xs font-bold text-slate-200">No custom behavior rules active</div>
          <p className="text-[11px] text-slate-400 max-w-md mx-auto">
            Add a rule or pick a quick preset above to reward combo streaks, grant shields on checkpoints, or trigger fever bursts automatically.
          </p>
        </div>
      ) : (
        rules.map((rule, ruleIdx) => {
          const hasGuard = Boolean(rule.condition);
          return (
            <div
              key={`${rule.id}-${ruleIdx}`}
              className="rounded-2xl bg-slate-900/75 border border-white/10 p-3.5 space-y-2.5"
            >
              {/* Rule ID + controls */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-amber-400/15 text-amber-300 shrink-0">
                    Rule #{ruleIdx + 1}
                  </span>
                  <input
                    type="text"
                    value={rule.id}
                    maxLength={40}
                    aria-label={`Rule ${ruleIdx + 1} ID`}
                    onChange={(e) => updateRuleAt(ruleIdx, { id: e.target.value })}
                    className="min-w-0 flex-1 px-2 py-1 rounded-lg bg-slate-950/80 border border-white/10 text-[11px] font-mono text-slate-200"
                  />
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => duplicateRuleAt(ruleIdx)}
                    className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-slate-300 cursor-pointer"
                    title="Duplicate rule"
                    aria-label="Duplicate rule"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteRuleAt(ruleIdx)}
                    className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/25 text-rose-300 cursor-pointer"
                    title="Delete rule"
                    aria-label="Delete rule"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* WHEN */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <label className="px-2.5 py-2 rounded-xl bg-slate-950/70 border border-white/5 text-xs">
                  <span className="block text-[10px] font-extrabold uppercase tracking-wider text-cyan-300 mb-1">
                    When (Event Trigger)
                  </span>
                  <select
                    value={rule.trigger}
                    onChange={(e) => updateRuleAt(ruleIdx, { trigger: e.target.value })}
                    className="w-full px-2 py-1.5 rounded-lg bg-slate-900 text-white text-xs border border-white/10"
                  >
                    {triggerOptions.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label} ({t.id})
                      </option>
                    ))}
                  </select>
                </label>

                {/* IF Guard Toggle */}
                <div className="px-2.5 py-2 rounded-xl bg-slate-950/70 border border-white/5 text-xs flex flex-col justify-between">
                  <label className="flex items-center justify-between gap-2 cursor-pointer">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-300">
                      If (Optional Guard)
                    </span>
                    <input
                      type="checkbox"
                      checked={hasGuard}
                      onChange={(e) => toggleGuard(ruleIdx, e.target.checked)}
                      className="accent-cyan-400"
                    />
                  </label>

                  {hasGuard && rule.condition ? (
                    <div className="grid grid-cols-3 gap-1.5 mt-1.5">
                      <select
                        value={rule.condition.metric}
                        onChange={(e) =>
                          updateRuleAt(ruleIdx, {
                            condition: { ...rule.condition!, metric: e.target.value },
                          })
                        }
                        className="px-1.5 py-1 rounded bg-slate-900 text-white text-[11px] border border-white/10"
                      >
                        {BEHAVIOR_RULE_METRICS.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                      <select
                        value={rule.condition.op}
                        onChange={(e) =>
                          updateRuleAt(ruleIdx, {
                            condition: {
                              ...rule.condition!,
                              op: e.target.value as BehaviorRuleConditionOp,
                            },
                          })
                        }
                        className="px-1.5 py-1 rounded bg-slate-900 text-white text-[11px] border border-white/10"
                      >
                        {BEHAVIOR_RULE_OPS.map((o) => (
                          <option key={o.op} value={o.op}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        value={Number(rule.condition.value ?? 0)}
                        onChange={(e) =>
                          updateRuleAt(ruleIdx, {
                            condition: {
                              ...rule.condition!,
                              value: Number(e.target.value || 0),
                            },
                          })
                        }
                        className="px-1.5 py-1 rounded bg-slate-900 text-white text-[11px] border border-white/10 font-mono"
                      />
                    </div>
                  ) : (
                    <span className="text-[11px] text-slate-500 mt-1">
                      Always fires when trigger occurs
                    </span>
                  )}
                </div>
              </div>

              {/* DO Actions */}
              <div className="px-2.5 py-2 rounded-xl bg-slate-950/70 border border-white/5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-300">
                    Do ({rule.actions.length} {rule.actions.length === 1 ? 'Action' : 'Actions'})
                  </span>
                  {rule.actions.length < 4 && (
                    <button
                      type="button"
                      onClick={() => addActionToRule(ruleIdx)}
                      className="text-[11px] font-bold text-cyan-300 hover:text-cyan-200 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      Add Action
                    </button>
                  )}
                </div>

                <div className="space-y-1.5">
                  {rule.actions.map((action, actionIdx) => {
                    const meta = getActionMeta(action.type);
                    return (
                      <div
                        key={actionIdx}
                        className="flex flex-wrap sm:flex-nowrap items-center gap-2 p-2 rounded-lg bg-slate-900/90 border border-white/10"
                      >
                        <select
                          value={action.type}
                          onChange={(e) => {
                            const nextType = e.target.value as BehaviorRuleActionType;
                            const nextMeta = getActionMeta(nextType);
                            updateActionAt(ruleIdx, actionIdx, {
                              type: nextType,
                              params: { ...nextMeta.defaultParams },
                            });
                          }}
                          className="px-2 py-1 rounded bg-slate-950 text-white text-xs border border-white/10 min-w-[155px]"
                        >
                          {BEHAVIOR_RULE_ACTION_META.map((m) => (
                            <option key={m.type} value={m.type}>
                              {m.label}
                            </option>
                          ))}
                        </select>

                        <div className="flex-1 min-w-[140px]">
                          {action.type === 'add_score' && (
                            <label className="flex items-center gap-1.5 text-[11px] text-slate-300">
                              <span>Points:</span>
                              <input
                                type="number"
                                min={0}
                                max={5000}
                                step={10}
                                value={Number(action.params.points ?? 50)}
                                onChange={(e) =>
                                  updateActionAt(ruleIdx, actionIdx, {
                                    ...action,
                                    params: { points: Math.max(0, Number(e.target.value || 0)) },
                                  })
                                }
                                className="w-24 px-2 py-1 rounded bg-slate-950 border border-white/10 text-cyan-300 font-mono text-xs"
                              />
                            </label>
                          )}

                          {action.type === 'grant_shield' && (
                            <label className="flex items-center gap-1.5 text-[11px] text-slate-300">
                              <span>Shields:</span>
                              <input
                                type="number"
                                min={1}
                                max={5}
                                step={1}
                                value={Number(action.params.count ?? 1)}
                                onChange={(e) =>
                                  updateActionAt(ruleIdx, actionIdx, {
                                    ...action,
                                    params: {
                                      count: Math.max(1, Math.min(5, Number(e.target.value || 1))),
                                    },
                                  })
                                }
                                className="w-20 px-2 py-1 rounded bg-slate-950 border border-white/10 text-emerald-300 font-mono text-xs"
                              />
                            </label>
                          )}

                          {action.type === 'trigger_fever' && (
                            <label className="flex items-center gap-2 text-[11px] text-slate-300">
                              <span>Duration:</span>
                              <input
                                type="range"
                                min={60}
                                max={600}
                                step={30}
                                value={Number(action.params.ticks ?? 180)}
                                onChange={(e) =>
                                  updateActionAt(ruleIdx, actionIdx, {
                                    ...action,
                                    params: { ticks: Number(e.target.value) },
                                  })
                                }
                                className="flex-1 accent-amber-300"
                              />
                              <span className="font-mono text-amber-300 shrink-0">
                                {(Number(action.params.ticks ?? 180) / 60).toFixed(1)}s
                              </span>
                            </label>
                          )}

                          {action.type === 'emit_cue' && (
                            <label className="flex items-center gap-1.5 text-[11px] text-slate-300">
                              <span>Cue:</span>
                              <input
                                type="text"
                                maxLength={32}
                                value={String(action.params.cue ?? 'perfect_spark')}
                                onChange={(e) =>
                                  updateActionAt(ruleIdx, actionIdx, {
                                    ...action,
                                    params: { cue: e.target.value },
                                  })
                                }
                                className="w-full px-2 py-1 rounded bg-slate-950 border border-white/10 text-cyan-200 font-mono text-xs"
                              />
                            </label>
                          )}

                          {(action.type === 'increment_combo' ||
                            action.type === 'reset_combo') && (
                            <span className="text-[11px] text-slate-400">{meta.description}</span>
                          )}
                        </div>

                        {rule.actions.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeActionFromRule(ruleIdx, actionIdx)}
                            className="p-1 rounded bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 cursor-pointer shrink-0"
                            title="Remove action"
                            aria-label="Remove action"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
