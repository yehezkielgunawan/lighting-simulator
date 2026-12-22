import { openDB } from 'idb';
export const store = () =>
  openDB('lumina', 1, {
    upgrade(db) {
      for (const name of ['sessions', 'models', 'presets'])
        db.createObjectStore(name);
    },
  });
