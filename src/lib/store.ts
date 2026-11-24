import { promises as fs } from "fs";
import path from "path";
import { seedDb } from "./seed";
import type { Db } from "./types";

const dbPath = path.join(process.cwd(), "data", "db.json");

export async function readDb(): Promise<Db> {
  try {
    const raw = await fs.readFile(dbPath, "utf-8");
    return JSON.parse(raw) as Db;
  } catch {
    const db = seedDb();
    await writeDb(db);
    return db;
  }
}

export async function writeDb(db: Db): Promise<void> {
  await fs.mkdir(path.dirname(dbPath), { recursive: true });
  await fs.writeFile(dbPath, JSON.stringify(db, null, 2), "utf-8");
}

export function newId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
