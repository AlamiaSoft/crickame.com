import type { MechanicPlugin, MechanicPluginRef } from './types';

const PLUGIN_REGISTRY = new Map<string, MechanicPlugin>();

export function registerMechanicPlugin(plugin: MechanicPlugin): void {
  if (!plugin || !plugin.id.trim()) {
    throw new Error('MechanicPlugin requires a non-empty id.');
  }
  PLUGIN_REGISTRY.set(plugin.id.trim(), plugin);
}

export function unregisterMechanicPlugin(id: string): boolean {
  return PLUGIN_REGISTRY.delete(id.trim());
}

export function getMechanicPlugin(id: string): MechanicPlugin | undefined {
  return PLUGIN_REGISTRY.get(id.trim());
}

export function listMechanicPlugins(): MechanicPlugin[] {
  return [...PLUGIN_REGISTRY.values()];
}

export function clearMechanicPluginsForTests(): void {
  PLUGIN_REGISTRY.clear();
}

export function validatePluginRefs(
  refs?: readonly MechanicPluginRef[]
): { valid: boolean; errors: string[] } {
  if (!refs || refs.length === 0) {
    return { valid: true, errors: [] };
  }

  const errors: string[] = [];
  for (let i = 0; i < refs.length; i++) {
    const ref = refs[i];
    if (!ref || typeof ref.pluginId !== 'string' || !ref.pluginId.trim()) {
      errors.push(`plugins[${i}] requires a non-empty pluginId.`);
      continue;
    }
    if (typeof ref.justification !== 'string' || ref.justification.trim().length < 12) {
      errors.push(
        `Level-3 plugin "${ref.pluginId}" requires a >= 12 char justification explaining why Level 1/2 capabilities were insufficient.`
      );
    }
    if (!PLUGIN_REGISTRY.has(ref.pluginId.trim())) {
      errors.push(`Level-3 plugin "${ref.pluginId}" is not registered in MechanicPluginRegistry.`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
