import { openDB, type IDBPDatabase } from 'idb';
import type { WciAuditData } from '../types';

const DB_NAME = 'wci-audit';
const DB_VERSION = 1;
const STORE = 'kv';
const DATA_KEY = 'wci_data';

let dbPromise: Promise<IDBPDatabase> | null = null;

function getDb(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE)) {
          db.createObjectStore(STORE);
        }
      },
    });
  }
  return dbPromise;
}

export async function idbLoadData(): Promise<WciAuditData | null> {
  try {
    const db = await getDb();
    const val = await db.get(STORE, DATA_KEY);
    if (!val) return null;
    return val as WciAuditData;
  } catch {
    return null;
  }
}

export async function idbSaveData(data: WciAuditData): Promise<boolean> {
  try {
    const db = await getDb();
    await db.put(STORE, data, DATA_KEY);
    return true;
  } catch {
    return false;
  }
}

export async function idbClearData(): Promise<void> {
  try {
    const db = await getDb();
    await db.delete(STORE, DATA_KEY);
  } catch {
    // ignore
  }
}

// Generic key-value helpers for attachments / snapshots / tasks
export async function idbGet<T>(key: string): Promise<T | null> {
  try {
    const db = await getDb();
    const val = await db.get(STORE, key);
    return (val ?? null) as T | null;
  } catch {
    return null;
  }
}

export async function idbSet(key: string, value: any): Promise<boolean> {
  try {
    const db = await getDb();
    await db.put(STORE, value, key);
    return true;
  } catch {
    return false;
  }
}

export async function idbDelete(key: string): Promise<void> {
  try {
    const db = await getDb();
    await db.delete(STORE, key);
  } catch {
    // ignore
  }
}