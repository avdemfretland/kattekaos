// Felles tilstand for appen: lageret og profilen som speler no.

import type { Lager } from '../storage/db';
import type { Profil } from '../storage/modell';

const FART: Record<Profil['innstillingar']['animasjonsfart'], number> = { sakte: 1.6, normal: 1, rask: 0.6 };

export class App {
  private ko: Promise<void> = Promise.resolve();
  profil: Profil | null = null;

  constructor(
    readonly rot: HTMLElement,
    readonly lager: Lager,
  ) {}

  async velProfil(p: Profil | null): Promise<void> {
    this.profil = p;
    this.brukInnstillingar();
    await this.lager.settSistProfil(p?.id ?? null);
  }

  /**
   * Endrar profilen i minnet med ein gong og lagrar i bakgrunnen. Lagringane
   * går etter kvarandre, så ei seinare endring aldri blir overskriven av ei eldre.
   */
  endra(fn: (p: Profil) => Profil): void {
    if (!this.profil) return;
    const ny = fn(this.profil);
    this.profil = ny;
    this.brukInnstillingar();
    this.ko = this.ko
      .then(() => this.lager.lagreProfil(ny))
      .catch((e) => console.error('Kunne ikkje lagre profilen', e));
  }

  /** Ventar til alt er lagra. */
  ferdigLagra(): Promise<void> {
    return this.ko;
  }

  /** Faktor for animasjonstider: 1 = normal. */
  get fart(): number {
    return FART[this.profil?.innstillingar.animasjonsfart ?? 'normal'];
  }

  private brukInnstillingar(): void {
    document.documentElement.style.setProperty('--fart', String(this.fart));
  }
}
