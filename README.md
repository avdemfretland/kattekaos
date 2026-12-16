# Skyvepuslespel – Få hunden ut!

Eit skyvepuslespel der tollerhunden må kome seg ut døra før uhellet skjer. Skyv kattane
unna, éi brikke om gongen. Laga av Jostein og Saga.

**Spel:** https://avdemfretland.github.io/skyvepuslespel/

Spelet kan installerast på iPad, telefon og datamaskin («Legg til på heimskjermen»), og
verkar utan nett etter første besøk. Profilar og framgang blir lagra lokalt på eininga.

## Innhald

- 30 brett i tre pakkar: «Kvelpeskulen», «Kattekaos» og «Kattmageddon»
- Uhellometer og stjerner etter kor få trekk du brukar
- Level-editor: lag eigne brett, sjekk dei med løysaren og del dei som fil
- Pikselgrafikk i 90-tals-stil, laga av `scripts/lag-figurar.ts`

## Utvikling

```sh
npm install
npm run dev             # utviklingstenar
npm test                # testar
npm run build           # verify-levels, typesjekk og bygg til dist/
npm run verify-levels   # sjekkar at alle brett kan løysast og at minTrekk stemmer
npm run generate-levels -- --brett 4x5 --tomme 2 --min 20 --max 40
npm run lag-figurar     # teiknar figurane i src/assets/ på nytt
npm run lag-appikon     # lagar appikona i public/
```

Kvar push til `main` blir testa, bygd og publisert på GitHub Pages
(`.github/workflows/pages.yml`).

Skriftene er VT323 og Pixelify Sans (SIL Open Font License).
