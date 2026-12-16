// Køyrer løysaren i ein Web Worker. Kan avbrytast, til dømes når spelaren går frå skjermen.

import type { Level } from '../engine/typar';
import type { Sjekksvar } from '../solver/arbeidar';

export interface Sjekking {
  svar: Promise<Sjekksvar>;
  avbryt: () => void;
}

export function sjekkBrett(level: Level): Sjekking {
  const arbeidar = new Worker(new URL('../solver/arbeidar.ts', import.meta.url), { type: 'module' });
  let avbryt = () => {};
  const svar = new Promise<Sjekksvar>((ferdig, feil) => {
    arbeidar.addEventListener('message', (e: MessageEvent<Sjekksvar>) => {
      arbeidar.terminate();
      ferdig(e.data);
    });
    arbeidar.addEventListener('error', (e) => {
      arbeidar.terminate();
      feil(new Error(e.message || 'Løysaren stoppa'));
    });
    avbryt = () => {
      arbeidar.terminate();
      feil(new DOMException('Avbrote', 'AbortError'));
    };
  });
  // Berre strukturelle data blir sende over, ikkje sjekkstatus o.l.
  const { id, namn, brett, dor, brikker } = level;
  arbeidar.postMessage({ id, namn, brett, dor, brikker });
  return { svar, avbryt };
}

export function sjekktekst(s: Pick<Sjekksvar, 'status' | 'minTrekk'>): string {
  switch (s.status) {
    case 'loyst':
      return `Løysbart på ${s.minTrekk} trekk`;
    case 'uloysbar':
      return 'Ikkje løysbart';
    case 'for-stort':
      return 'For stort til å sjekke';
  }
}
