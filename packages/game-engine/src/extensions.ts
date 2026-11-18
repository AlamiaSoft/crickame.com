/**
 * GamePad Base Engine Plugin and Extension Registration (P5-13)
 */

export interface IEnginePlugin {
  name: string;
  version: string;
  supportedGdkVersion: string;
  onInit?: (context: unknown) => void;
  onCommand?: (command: unknown) => void;
  onEvent?: (event: unknown) => void;
  onDispose?: () => void;
}

export class PluginRegistry {
  private readonly plugins = new Map<string, IEnginePlugin>();

  register(plugin: IEnginePlugin, currentGdkVersion = '1.0.0'): void {
    if (!plugin.name || !plugin.version) {
      throw new Error('Plugin must provide a name and version.');
    }

    // Semantic major version check
    const pluginMajor = parseInt(plugin.supportedGdkVersion.split('.')[0] || '1', 10);
    const gdkMajor = parseInt(currentGdkVersion.split('.')[0] || '1', 10);

    if (pluginMajor !== gdkMajor) {
      throw new Error(
        `Incompatible plugin '${plugin.name}' (supports GDK v${plugin.supportedGdkVersion}, current is v${currentGdkVersion}).`
      );
    }

    this.plugins.set(plugin.name, plugin);
  }

  get(name: string): IEnginePlugin | undefined {
    return this.plugins.get(name);
  }

  list(): IEnginePlugin[] {
    return Array.from(this.plugins.values());
  }
}
