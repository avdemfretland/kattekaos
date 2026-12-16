# Figurar

Figurane er pikselkunst i 90-tals eventyrspelstil, 32 pikslar per rute. Dei blir laga av
`scripts/lag-figurar.ts` (`npm run lag-figurar`), men kvar figur er ei vanleg SVG-fil og kan
bytast ut, til dømes med teikningar Saga lagar sjølv.

| Fil | Brikke | viewBox |
|---|---|---|
| `hund.svg` | Tollerhunden, 2×2 | `0 0 64 64` |
| `katt-liten.svg` | Kvit kattunge, 1×1 | `0 0 32 32` |
| `katt-liggjande.svg` | Katt som ligg utstrekt, 2×1 | `0 0 64 32` |
| `katt-staande.svg` | Katt som sit rak, 1×2 | `0 0 32 64` |
| `katt-stor.svg` | Skurkekatten, 2×2 | `0 0 64 64` |
| `dor.svg` | Ytterdøra, sett ovanfrå (innsida øvst) | `0 0 64 20` |
| `flis-lys.svg`, `flis-mork.svg` | Golvfliser, 1×1 | `0 0 32 32` |
| `stjerne.svg`, `stjerne-tom.svg` | Stjerner i menyane og på siger-skjermen | `0 0 14 13` |
| `las.svg` | Lås på pakkar som ikkje er opna | `0 0 10 14` |
| `avatar-*.svg` | Avatarane til profilane (rev, ugle, ekorn, bjorn, hare, frosk, pingvin, skjelpadde) | `0 0 16 16` |

Teksten brukar pikselskriftene VT323 (brødtekst, knappar og tal) og Pixelify Sans (overskrifter), begge med SIL Open Font License, installerte som `@fontsource/vt323` og `@fontsource/pixelify-sans`.

Ei rute er 32 × 32 pikslar. Hald figuren innanfor viewBox-en, gjerne med litt luft til kanten.
Bruk `shape-rendering="crispEdges"` så pikslane blir skarpe.

## Klassar som animasjonane brukar (valfrie)

Ein ny figur treng ikkje ha desse. Manglar dei, blir figuren berre ståande i ro.

- Hunden: `hale` (lograr), `bein-v` og `bein-h` (trippar og kryssar beina), `bryn`
  (uroleg og flau), `sveitte`, `oyre` (heng ved uhell), `raudme` (flau), `tunge`.
- Kattane: `auge` (blinkar), `munn` (blir gøymd når katten fresar), `fresemunn` (blir synleg
  når katten fresar). Skurkekatten har òg `bryn` og `bart` (dirrar når han fresar).
- Kattungen: `auge-opne` (forskrekka auge som blir synlege når han blir støytt borti).
- Døra: `ute`, `dorstokk`, `dormatte`, `dorblad`.

Element som skal vere usynlege til å byrje med, får `opacity="0"`.
