import { getDb, getDefaultManager, DatabaseManager } from './database.js';

/**
 * The singleton BetterSQLite3 database instance.
 * Automatically initialized with schema on startup if needed.
 * 
 * @deprecated Use `getDb()` or `getDefaultManager()` for better testability.
 */
export const db = getDb();

/**
 * Re-export DatabaseManager utilities for DI support
 */
export { getDb, getDefaultManager, DatabaseManager };
export type { DatabaseConfig } from './database.js';

