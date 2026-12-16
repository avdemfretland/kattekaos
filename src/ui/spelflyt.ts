// Startar eit level og koplar spelet til profilen: lagring, siger, uhell og «Neste».

import { pakkestatus } from '../engine/progresjon';
import { haldFram } from '../engine/spel';
import type { Level, LevelPakke } from '../engine/typar';
import { fjernGjeldandeSpel, lagraStilling, lagreGjeldandeSpel, registrerSiger, registrerUhell } from '../storage/profil';
import type { App } from './app';
import { pakkar } from './levels';
import { visLevelval } from './levelval';
import { visSpel } from './spelskjerm';

export function finnLevel(id: string): { pakke: LevelPakke; level: Level } | undefined {
  for (const pakke of pakkar) {
    const level = pakke.level.find((l) => l.id === id);
    if (level) return { pakke, level };
  }
  return undefined;
}

/** Neste level: neste i same pakke, eller første i neste pakke om ho er open. */
function nesteLevel(app: App, level: Level): Level | undefined {
  const status = pakkestatus(pakkar, app.profil!.framgang);
  const pi = pakkar.findIndex((p) => p.level.includes(level));
  const pakke = pakkar[pi]!;
  const i = pakke.level.indexOf(level);
  if (i + 1 < pakke.level.length) return pakke.level[i + 1];
  return status[pi + 1]?.open ? pakkar[pi + 1]!.level[0] : undefined;
}

export function startLevel(app: App, level: Level, fortset: boolean): void {
  const profil = app.profil!;
  const pakke = pakkar.find((p) => p.level.includes(level))!;
  const stilling = fortset ? lagraStilling(profil, level) : null;
  // Eit nytt brett erstattar eit eventuelt lagra spel
  if (!stilling) app.endra(fjernGjeldandeSpel);

  let nyttOpna: string | undefined;
  visSpel(app.rot, level, {
    tilbake: () => visLevelval(app, pakke.id),
    neste: () => {
      const n = nesteLevel(app, level);
      return n ? () => startLevel(app, n, false) : undefined;
    },
    sigertillegg: () => nyttOpna && `Ny pakke opna: «${nyttOpna}»!`,
    fortset: stilling ? haldFram(level, stilling, profil.gjeldandeSpel!.trekk) : undefined,
    fart: app.fart,
    lyd: app.profil!.innstillingar.lyd,
    vedEndring: (spel) => app.endra((p) => lagreGjeldandeSpel(p, spel)),
    vedSiger: (spel) => {
      const for_ = pakkestatus(pakkar, app.profil!.framgang);
      app.endra((p) => registrerSiger(p, spel));
      const etter = pakkestatus(pakkar, app.profil!.framgang);
      nyttOpna = etter.find((s, i) => s.open && !for_[i]!.open)?.pakke.namn;
    },
    vedUhell: () => app.endra(registrerUhell),
  });
}
