import fs from 'node:fs';
import path from 'node:path';

/**
 * Oddiy va ishonchli JSON Fayl Ombori (Modulli Monolit — Storage qatlami).
 */
export class JsonStore {
  constructor(dbPath, seedPath) {
    this.dbPath = dbPath;
    this.seedPath = seedPath;
  }

  ensureInitialized() {
    const dir = path.dirname(this.dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (!fs.existsSync(this.dbPath)) {
      const seedData = fs.readFileSync(this.seedPath, 'utf-8');
      fs.writeFileSync(this.dbPath, seedData, 'utf-8');
    }
  }

  read() {
    this.ensureInitialized();
    const raw = fs.readFileSync(this.dbPath, 'utf-8');
    return JSON.parse(raw);
  }

  write(state) {
    this.ensureInitialized();
    const tmpPath = `${this.dbPath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), 'utf-8');
    fs.renameSync(tmpPath, this.dbPath);
  }

  reset() {
    const seedRaw = fs.readFileSync(this.seedPath, 'utf-8');
    const seedState = JSON.parse(seedRaw);
    this.write(seedState);
    return seedState;
  }
}
