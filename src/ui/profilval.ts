// Skjerm 1: Profilval. Vel, opprett, endre, slett og importer profilar.

import { ProfilFeil } from '../storage/migrering';
import { AVATAR_IDAR, AVATARAR, MAKS_NAMNELENGD, type AvatarId, type Profil } from '../storage/modell';
import { endraProfil, importerProfil, lagProfil, nyProfilId } from '../storage/profil';
import type { App } from './app';
import { melding, spor } from './dialog';
import { el, knapp } from './dom';
import { avatarbilete } from './ikon';
import { visPakkar } from './pakkeoversikt';

export async function visProfilval(app: App): Promise<void> {
  const profilar = await app.lager.hentProfilar();
  const sist = await app.lager.hentSistProfil();

  const liste = el('div', { class: 'profilliste' });
  for (const p of profilar) {
    const kort = el(
      'div',
      { class: p.id === sist ? 'profilkort sist' : 'profilkort' },
      el('span', { class: 'avatar', 'aria-hidden': 'true' }, avatarbilete(p.avatar)),
      el('span', { class: 'namn' }, p.namn),
    );
    const vel = knapp('', () => void spel(p), 'vel');
    vel.setAttribute('aria-label', `Spel som ${p.namn}`);
    const endre = knapp('Endre', () => visSkjema(app, p), 'endre liten');
    endre.setAttribute('aria-label', `Endre ${p.namn}`);
    kort.append(vel, endre);
    liste.append(kort);
  }
  const ny = knapp('+ Ny profil', () => visSkjema(app, null), 'profilkort ny');
  liste.append(ny);

  const fil = el('input', { type: 'file', accept: '.json,application/json', hidden: true }) as HTMLInputElement;
  fil.addEventListener('change', () => {
    const f = fil.files?.[0];
    fil.value = '';
    if (f) void importer(app, f);
  });

  app.rot.replaceChildren(
    el(
      'main',
      { class: 'profilval' },
      el('h1', {}, 'Kven spelar?'),
      profilar.length === 0 ? el('p', {}, 'Lag ein profil for å byrje. Framgangen blir lagra på denne eininga.') : null,
      liste,
      el('p', { class: 'import' }, knapp('Hent profil frå fil', () => fil.click(), 'liten'), fil),
    ),
  );

  async function spel(p: Profil): Promise<void> {
    await app.velProfil(p);
    visPakkar(app);
  }
}

/** Skjema for ny profil (p = null) eller for å endre ein profil. */
function visSkjema(app: App, p: Profil | null): void {
  let avatar: AvatarId = p?.avatar ?? AVATAR_IDAR[Math.floor(Math.random() * AVATAR_IDAR.length)]!;

  const namn = el('input', {
    id: 'profilnamn',
    type: 'text',
    maxlength: MAKS_NAMNELENGD,
    autocomplete: 'off',
    required: true,
    value: p?.namn ?? '',
  }) as HTMLInputElement;

  const avatarar = el('div', { class: 'avatarval', role: 'radiogroup', 'aria-label': 'Avatar' });
  const avatarKnappar = AVATAR_IDAR.map((id) => {
    const b = knapp('', () => {
      avatar = id;
      oppdater();
    });
    b.append(avatarbilete(id));
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-label', AVATARAR[id].namn);
    b.title = AVATARAR[id].namn;
    avatarar.append(b);
    return [id, b] as const;
  });
  const oppdater = () => {
    for (const [id, b] of avatarKnappar) b.setAttribute('aria-checked', String(id === avatar));
  };
  oppdater();

  const feil = el('p', { class: 'feil', role: 'alert' });

  const skjema = el(
    'form',
    { class: 'profilskjema' },
    el('h1', {}, p ? 'Endre profil' : 'Ny profil'),
    el('label', { for: 'profilnamn' }, 'Namn'),
    namn,
    el('p', { class: 'etikett' }, 'Vel eit dyr'),
    avatarar,
    feil,
    el(
      'div',
      { class: 'knappar' },
      knapp('Avbryt', () => void visProfilval(app)),
      el('button', { type: 'submit', class: 'hovud' }, p ? 'Lagre' : 'Lag profil'),
    ),
  );
  if (p) {
    skjema.append(el('p', { class: 'slett' }, knapp('Slett profil', () => void slett(app, p), 'fare liten')));
  }

  skjema.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const ny = p ? endraProfil(p, { namn: namn.value, avatar }) : lagProfil(namn.value, avatar);
      await app.lager.lagreProfil(ny);
      if (app.profil?.id === ny.id) app.profil = ny;
      await visProfilval(app);
    } catch (err) {
      feil.textContent = err instanceof ProfilFeil ? err.message : 'Noko gjekk gale. Prøv igjen.';
      namn.focus();
    }
  });

  app.rot.replaceChildren(el('main', { class: 'profilval' }, skjema));
  namn.focus();
}

async function slett(app: App, p: Profil): Promise<void> {
  const svar = await spor(
    `Slette profilen «${p.namn}»?`,
    'All framgang, alle stjerner og eigne brett i profilen blir borte. Dette kan ikkje angrast. ' +
      'Eksporter profilen under Innstillingar først om du vil ta vare på han.',
    [
      { tekst: 'Avbryt', verdi: false, klasse: 'hovud' },
      { tekst: 'Slett', verdi: true, klasse: 'fare' },
    ],
  );
  if (!svar) return;
  await app.lager.slettProfil(p.id);
  if (app.profil?.id === p.id) await app.velProfil(null);
  await visProfilval(app);
}

async function importer(app: App, fil: File): Promise<void> {
  let p: Profil;
  try {
    p = importerProfil(await fil.text());
  } catch (e) {
    await melding('Kunne ikkje hente profilen', e instanceof ProfilFeil ? e.message : 'Fila kunne ikkje lesast.');
    return;
  }
  const finst = await app.lager.hentProfil(p.id);
  if (finst) {
    const val = await spor(
      'Profilen finst alt',
      `Det finst alt ein profil som heiter «${finst.namn}» på denne eininga. ` +
        'Vil du byte han ut med den frå fila, eller leggje den frå fila til som ein ny profil?',
      [
        { tekst: 'Avbryt', verdi: 'avbryt' as const },
        { tekst: 'Legg til som ny', verdi: 'ny' as const },
        { tekst: 'Byt ut', verdi: 'byt' as const, klasse: 'fare' },
      ],
    );
    if (!val || val === 'avbryt') return;
    if (val === 'ny') {
      p = { ...p, id: nyProfilId(), namn: `${p.namn} (kopi)`.slice(0, MAKS_NAMNELENGD), oppretta: new Date().toISOString() };
    }
  }
  await app.lager.lagreProfil(p);
  if (app.profil?.id === p.id) app.profil = p;
  await visProfilval(app);
}
