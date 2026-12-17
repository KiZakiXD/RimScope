/* RimScope — by @kizakixd (github.com/KiZakiXD · instagram @iamkizakixd) */
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { defaultProfile, validateProfile } from '../engine/profile.js';

/** Tiny JSON profile store with atomic writes. No database needed. */
export class ProfileStore {
  constructor(filePath) {
    this.filePath = filePath;
    this.profiles = new Map();
    this.loaded = false;
  }

  async load() {
    try {
      const raw = await readFile(this.filePath, 'utf8');
      const list = JSON.parse(raw);
      for (const item of Array.isArray(list) ? list : []) {
        try {
          const profile = validateProfile(item);
          this.profiles.set(profile.id, profile);
        } catch {
          // Skip a corrupt entry instead of refusing to start.
        }
      }
    } catch {
      // First run: seed below.
    }
    if (!this.profiles.has('default')) {
      this.profiles.set('default', defaultProfile());
    }
    this.loaded = true;
    return this;
  }

  list() {
    return [...this.profiles.values()];
  }

  get(id) {
    return this.profiles.get(id) ?? null;
  }

  async save(input) {
    const profile = validateProfile(input);
    this.profiles.set(profile.id, profile);
    await this.#flush();
    return profile;
  }

  async remove(id) {
    if (id === 'default') throw new Error('The default profile cannot be deleted');
    const existed = this.profiles.delete(id);
    if (existed) await this.#flush();
    return existed;
  }

  async #flush() {
    await mkdir(dirname(this.filePath), { recursive: true });
    const tmp = `${this.filePath}.tmp-${process.pid}`;
    await writeFile(tmp, `${JSON.stringify(this.list(), null, 2)}\n`, 'utf8');
    await rename(tmp, this.filePath);
  }
}
