// IndexedDB-lagring av profilar, via `idb`.

import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { migrer } from './migrering';
import type { Profil } from './modell';

const DB_NAMN = 'skyvepuslespel';
const DB_VERSJON = 1;

interface Skjema extends DBSchema {
  profilar: { key: string; value: unknown };
  meta: { key: string; value: unknown };
}

export interface Lager {
  hentProfilar(): Promise<Profil[]>;
  hentProfil(id: string): Promise<Profil | null>;
  lagreProfil(p: Profil): Promise<void>;
  slettProfil(id: string): Promise<void>;
  hentSistProfil(): Promise<string | null>;
  settSistProfil(id: string | null): Promise<void>;
  lukk(): void;
}

export async function opnaLager(namn = DB_NAMN): Promise<Lager> {
  const db: IDBPDatabase<Skjema> = await openDB<Skjema>(namn, DB_VERSJON, {
    upgrade(db) {
      if (!db.objectStoreNames.contains('profilar')) db.createObjectStore('profilar', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta');
    },
  });

  /** Profilar som ikkje kan lesast, blir hoppa over i staden for å stoppe appen. */
  const les = (raw: unknown): Profil | null => {
    try {
      return migrer(raw);
    } catch (e) {
      console.warn('Kunne ikkje lese profil', e);
      return null;
    }
  };

  return {
    async hentProfilar() {
      const alle = (await db.getAll('profilar')).map(les).filter((p): p is Profil => p !== null);
      return alle.sort((a, b) => a.oppretta.localeCompare(b.oppretta));
    },
    async hentProfil(id) {
      const raw = await db.get('profilar', id);
      return raw === undefined ? null : les(raw);
    },
    async lagreProfil(p) {
      await db.put('profilar', p);
    },
    async slettProfil(id) {
      const tx = db.transaction(['profilar', 'meta'], 'readwrite');
      await tx.objectStore('profilar').delete(id);
      if ((await tx.objectStore('meta').get('sistProfil')) === id) await tx.objectStore('meta').delete('sistProfil');
      await tx.done;
    },
    async hentSistProfil() {
      const v = await db.get('meta', 'sistProfil');
      return typeof v === 'string' ? v : null;
    },
    async settSistProfil(id) {
      if (id === null) await db.delete('meta', 'sistProfil');
      else await db.put('meta', id, 'sistProfil');
    },
    lukk() {
      db.close();
    },
  };
}

/** Ber nettlesaren om å ikkje slette dataa våre. Gjev true om det blei innvilga. */
export async function beOmVarigLagring(): Promise<boolean> {
  try {
    if (await navigator.storage?.persisted?.()) return true;
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}
