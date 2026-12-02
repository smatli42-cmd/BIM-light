# 59 – Sandbox: info box, 1. část

Rozsah: `apps/sandbox/src/ui/infobox/`, soubory `ArcSills.tsx` až `RoofNewInfo.tsx` – 28 souborů.
Cesty jsou od `apps/sandbox/src/ui/infobox/`.

Jak jsem část četl: rozcestník info boxu (`InfoContent.tsx`) a kontrolu modelu (`ModelCheck.tsx`) řádek po
řádku; ostatní panely jsem prošel na volané příkazy (jeden nebo víc na jednu akci), na výpočty jádra volané
při vykreslení a na přímé zásahy do modelu.

Obecně: panely jsou tenké – čtou model, zobrazí hodnoty a každou změnu pošlou jedním příkazem registru; u více
vybraných prvků příkazy berou seznam id (`beamIds`, `draftIds`, `roomIds`), takže úprava výběru je jeden krok
Zpět. Žádný panel nemění model jinak než příkazem. Panely nemají vlastní testy, ověřují je testy v prohlížeči.

## Nálezy

**59-1 | RoofInfo.tsx:76 a 116 | C | nízký | jisté**
Panel střechy počítá geometrii střechy (kostra a roviny, bez mezipaměti – 19-1) dvakrát při každém
vykreslení, a protože se info box překresluje při každém pohybu myši (58-1), s vybranou střechou se geometrie
počítá dvakrát na každý pohyb myši.
Návrh: mezipaměť geometrie střechy v jádře (19-1) to vyřeší na jednom místě.

**59-2 | ModelCheck.tsx:11–20 | D | nízký | jisté**
Výsledek „Zkontrolovat podlaží“ se uloží do stavu panelu a po úpravě modelu se neobnoví ani neoznačí jako
starý: po opravě stěny seznam dál ukazuje původní varování a počet. Klik na zastaralé varování vybere jen
stěny, které ještě existují.
Návrh: výsledek svázat s verzí modelu (po změně ho skrýt nebo přepočítat).

**59-3 | InfoContent.tsx:40–70 (`Selection`) | B | nízký | jisté**
Rozcestník vybraných prvků je další ruční výčet druhů (04-3): stěny, otvory, otvory v desce, místnosti, řezy,
výškové kóty, popisy skladby, vikýř, střechy, trámy, schodiště, zábradlí, 2D kresba, desky, kóty. Elektro
v něm není (má vlastní panel jinde) a nový druh prvku se musí doplnit ručně tady i ve výběru.
Návrh: registr „druh prvku → panel“ na jednom místě společně s 50-5.

## Bez nálezů

`ArcSills.tsx`, `BeamArray.tsx`, `BeamEnds.tsx`, `BeamInfo.tsx`, `BeamMemberInfo.tsx`, `BeamNewInfo.tsx`,
`BeamPlaceInfo.tsx`, `BeamStoreyWarn.tsx`, `CompositionTagInfo.tsx`, `CoveringSection.tsx`,
`CoveringTiles.tsx`, `CoveringZones.tsx`, `DraftFields.tsx`, `DraftInfo.tsx`, `DraftToWall.tsx`,
`GroupCopyChoice.tsx`, `GroupInfo.tsx`, `GroupInstance.tsx`, `JoinInfo.tsx`, `LevelDimInfo.tsx`,
`LevelDimSection.tsx`, `NewStatus.tsx`, `NewWallHeight.tsx`, `RoofEdges.tsx`, `RoofNewInfo.tsx`.
