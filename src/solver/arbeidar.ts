// Web Worker som køyrer løysaren, så grensesnittet ikkje frys medan han søkjer.

import type { Level } from '../engine/typar';
import { loys } from './loysar';

export interface Sjekksvar {
  status: 'loyst' | 'uloysbar' | 'for-stort';
  minTrekk: number | null;
}

self.addEventListener('message', (e: MessageEvent<Level>) => {
  const r = loys(e.data);
  const svar: Sjekksvar = { status: r.status, minTrekk: r.status === 'loyst' ? r.minTrekk : null };
  self.postMessage(svar);
});
