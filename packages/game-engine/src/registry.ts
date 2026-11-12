import type { AnyGameAdapter, GameManifest } from './contracts';

/** An allow-listed registry. It never loads executable code from database/user input. */
export class GameRegistry {
  private readonly byId = new Map<string, AnyGameAdapter>();
  private readonly bySlug = new Map<string, AnyGameAdapter>();

  register(adapter: AnyGameAdapter): void {
    const manifest = adapter?.manifest;
    if (!manifest || !/^[a-z][a-z0-9-]{1,47}$/.test(manifest.id)) {
      throw new Error('Game manifest requires a valid stable id.');
    }
    if (!/^[a-z][a-z0-9-]{1,47}$/.test(manifest.slug)) {
      throw new Error('Game manifest requires a valid URL slug.');
    }
    if (!manifest.name?.trim() || !manifest.description?.trim()) {
      throw new Error('Game manifest requires a name and description.');
    }
    if (!/^\d+\.\d+\.\d+/.test(manifest.version) || manifest.contractVersion < 1) {
      throw new Error('Game manifest version or contractVersion is invalid.');
    }
    if (!Number.isInteger(manifest.estimatedMinutes) || manifest.estimatedMinutes < 1) {
      throw new Error('Game manifest estimatedMinutes must be a positive integer.');
    }
    if (this.byId.has(manifest.id) || this.bySlug.has(manifest.slug)) {
      throw new Error(`Duplicate game id or slug: ${manifest.id}/${manifest.slug}`);
    }
    this.byId.set(manifest.id, adapter);
    this.bySlug.set(manifest.slug, adapter);
  }

  getById(id: string): AnyGameAdapter | undefined {
    return this.byId.get(id);
  }

  getBySlug(slug: string): AnyGameAdapter | undefined {
    return this.bySlug.get(slug);
  }

  list(): GameManifest[] {
    return Array.from(this.byId.values())
      .map((adapter) => ({ ...adapter.manifest }))
      .sort((a, b) => a.id.localeCompare(b.id));
  }
}
