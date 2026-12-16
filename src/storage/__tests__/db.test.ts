import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { opnaLager, type Lager } from '../db';
import { lagProfil } from '../profil';

let lager: Lager | null = null;
let n = 0;
const opna = async () => (lager = await opnaLager(`test-${n++}`));
afterEach(() => lager?.lukk());

describe('IndexedDB-lager', () => {
  it('lagrar, hentar, oppdaterer og slettar profilar', async () => {
    const db = await opna();
    const a = lagProfil('Saga', 'rev', 'p-a', new Date('2026-01-01'));
    const b = lagProfil('Jostein', 'ugle', 'p-b', new Date('2026-01-02'));
    await db.lagreProfil(b);
    await db.lagreProfil(a);
    expect((await db.hentProfilar()).map((p) => p.id)).toEqual(['p-a', 'p-b']); // sortert etter oppretta
    await db.lagreProfil({ ...a, namn: 'Saga F.' });
    expect((await db.hentProfil('p-a'))?.namn).toBe('Saga F.');
    await db.slettProfil('p-a');
    expect(await db.hentProfil('p-a')).toBeNull();
    expect(await db.hentProfilar()).toHaveLength(1);
  });
  it('hugsar sist brukte profil og gløymer han ved sletting', async () => {
    const db = await opna();
    await db.lagreProfil(lagProfil('Saga', 'rev', 'p-a'));
    expect(await db.hentSistProfil()).toBeNull();
    await db.settSistProfil('p-a');
    expect(await db.hentSistProfil()).toBe('p-a');
    await db.slettProfil('p-a');
    expect(await db.hentSistProfil()).toBeNull();
  });
  it('hoppar over øydelagde profilar i staden for å krasje', async () => {
    const varsel = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const db = await opna();
    await db.lagreProfil(lagProfil('Saga', 'rev', 'p-a'));
    await db.lagreProfil({ id: 'p-x', schemaVersion: 'tull' } as never);
    expect((await db.hentProfilar()).map((p) => p.id)).toEqual(['p-a']);
    expect(await db.hentProfil('p-x')).toBeNull();
    expect(varsel).toHaveBeenCalled();
    varsel.mockRestore();
  });
});
