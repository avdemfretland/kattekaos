// Grunntypar for spelmotoren. Ingen avhengnad til DOM eller nettlesar.

/** Største brettstorleik koden skal tole (sjå spesifikasjonen, del 3). */
export const MAKS_BRETTSIDE = 8;

export interface Brett {
  /** Breidd i ruter */
  b: number;
  /** Høgd i ruter */
  h: number;
}

export type DorSide = 'top' | 'bottom' | 'left' | 'right';

export interface Dor {
  side: DorSide;
  /** Første rute langs sida (x for top/bottom, y for left/right) */
  forskyving: number;
}

/** `hund` er målbrikka. `katt` får figur etter storleiken. Fleire typar kan kome. */
export type BrikkeType = 'hund' | 'katt' | (string & {});

export interface Brikke {
  id: string;
  type: BrikkeType;
  b: number;
  h: number;
  /** Øvste venstre rute, (0,0) er øvst til venstre */
  x: number;
  y: number;
}

/** Ei spelstilling er lista over brikker med posisjonane deira. Blir aldri endra på staden. */
export type Stilling = readonly Brikke[];

export interface Level {
  id: string;
  namn: string;
  brett: Brett;
  dor: Dor;
  brikker: Brikke[];
  minTrekk?: number | null;
  uhellometerKapasitet?: number | null;
}

/** Det motoren treng å vite om brettet for å avgjere trekk og siger. */
export interface Oppsett {
  brett: Brett;
  dor: Dor;
}

export type Retning = 'opp' | 'ned' | 'venstre' | 'hogre';

export const RETNINGAR: readonly Retning[] = ['opp', 'ned', 'venstre', 'hogre'];

export const RETNINGSVEKTOR: Readonly<Record<Retning, { dx: number; dy: number }>> = {
  opp: { dx: 0, dy: -1 },
  ned: { dx: 0, dy: 1 },
  venstre: { dx: -1, dy: 0 },
  hogre: { dx: 1, dy: 0 },
};

/** Eitt trekk: éi brikke glir `steg` ruter (≥ 1) i éi retning. */
export interface Trekk {
  brikkeId: string;
  retning: Retning;
  steg: number;
}

/** Ein level-pakke, lagra som éi JSON-fil i `levels/`. */
export interface LevelPakke {
  id: string;
  namn: string;
  level: Level[];
}
