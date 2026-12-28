import { openDB, type IDBPDatabase } from "idb";

/**
 * Album reading progress record
 */
export interface AlbumProgress {
  albumId: string;
  /** Relay cursor for the last viewed image */
  cursor: string;
  /** Image index (0-based) */
  index: number;
  /** Timestamp of last update */
  updatedAt: number;
}

const DB_NAME = "album-progress";
const STORE_NAME = "progress";
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase> | null = null;

/**
 * Get or create IndexedDB instance
 */
function getDB(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: "albumId" });
        }
      },
    });
  }
  return dbPromise;
}

/**
 * Save album reading progress
 */
export async function saveProgress(
  progress: Omit<AlbumProgress, "updatedAt">,
): Promise<void> {
  const db = await getDB();
  await db.put(STORE_NAME, {
    ...progress,
    updatedAt: Date.now(),
  });
}

/**
 * Get album reading progress
 */
export async function getProgress(
  albumId: string,
): Promise<AlbumProgress | undefined> {
  const db = await getDB();
  return db.get(STORE_NAME, albumId);
}

/**
 * Delete album reading progress
 */
export async function deleteProgress(albumId: string): Promise<void> {
  const db = await getDB();
  await db.delete(STORE_NAME, albumId);
}

/**
 * Clean old progress records, keep only the most recent ones
 */
export async function cleanOldProgress(keepCount = 1000): Promise<void> {
  const db = await getDB();
  const all = await db.getAll(STORE_NAME);
  if (all.length > keepCount) {
    const sorted = all.sort((a, b) => b.updatedAt - a.updatedAt);
    const toDelete = sorted.slice(keepCount);
    const tx = db.transaction(STORE_NAME, "readwrite");
    await Promise.all([
      ...toDelete.map((item) => tx.store.delete(item.albumId)),
      tx.done,
    ]);
  }
}

/**
 * Get all progress records count
 */
export async function getProgressCount(): Promise<number> {
  const db = await getDB();
  return db.count(STORE_NAME);
}
