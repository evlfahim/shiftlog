export * from './types.js';
export { openDb, migrate } from './db.js';
export type { DB } from './db.js';
export const CORE_VERSION = '0.1.0';
export function hello(): string {
  return 'shiftlog-core';
}
