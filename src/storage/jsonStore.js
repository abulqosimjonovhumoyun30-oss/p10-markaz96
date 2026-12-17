import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/**
 * Oddiy va ishonchli JSON Fayl Ombori (Modulli Monolit — Storage qatlami).
 * Lokal muhitda data/db.json dan, Vercel serverless muhitida esa /tmp/p10-db.json dan foydalanadi.
 */
export class JsonStore {
  constructor(dbPath, seedPath) {
    this.isVercel = Boolean(process.env.VERCEL);
    this.dbPath = this.isVercel ? path.join(os.tmpdir(), 'p10-markaz96-db.json') : dbPath;
    this.seedPath = seedPath;
    this.memoryState = null;
  }

  ensureInitialized() {
    if (this.memoryState) return;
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
    if (this.isVercel && this.memoryState) {
      return structuredClone(this.memoryState);
    }
    const raw = fs.readFileSync(this.dbPath, 'utf-8');
    const parsed = JSON.parse(raw);
    if (this.isVercel) {
      this.memoryState = structuredClone(parsed);
    }
    return parsed;
  }

  write(state) {
    this.ensureInitialized();
    if (this.isVercel) {
      this.memoryState = structuredClone(state);
    }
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
