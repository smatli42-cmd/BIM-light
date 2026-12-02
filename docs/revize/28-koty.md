# 28 – Kóty (jádro)

Rozsah: `packages/core/src/dimension/` – 34 souborů (z toho 14 testů, 2 migrace jsou v části 03).
Cesty jsou od `packages/core/src/`.

Jak jsem část četl: data (`types.ts`), měření (`measure.ts`), odkazy na hrany desek, trámů a 2D kresby
(`outline-ref.ts`) a kresbu (`draw.ts`) řádek po řádku; rozvržení kóty (`layout.ts`, `layout-text.ts`,
`text-shift.ts`, `marker.ts`, `radial.ts`, `arc-dim.ts`), dočasné kóty (`temporary.ts`, `outline-temp.ts`),
zarovnání (`align.ts`) a kótu celé stěny (`whole-wall.ts`) na stavbu, výjimky a pevné hodnoty.

Obecně: kóta neukládá geometrii, jen odkazy na líce (stěna + líc, případně hrana otvoru) nebo na hranu / roh
obrysu a polohu kótovací čáry; hodnota se měří z modelu (základ 4). Patří podlaží a skupině anotací (základ 28).
Oblouk má vlastní druhy měření (délka, tětiva, poloměr, průměr, kóta po oblouku).

## Nálezy

**28-1 | dimension/measure.ts:37–46 (`facePath`), dimension/outline-ref.ts:57–59, dimension/draw.ts:39, 58 | A | střední | jisté**
Kóta s odkazem na prvek, který v modelu není, vyhodí při měření i kreslení obyčejnou výjimku („Stěna …
neexistuje“, „Hrana desky … neexistuje“). Kresba půdorysu nemá kolem jednotlivých prvků žádné zachycení chyb,
takže jediná taková kóta shodí kresbu celého podlaží (okno ukáže hlášku hranice chyb) a kótu nejde vybrat ani
smazat myší. Příkazy mazání odkazy uklízejí, ale ne všechny cesty (09-4: `wall.fromDraft` se smazáním čáry;
soubor s visícím odkazem, 02-1). Výškové kóty a kóty v řezu to řeší správně – nenajdou-li prvek, vrátí „nic“.
Návrh: měření ať vrací „nelze“ místo výjimky a kresba takovou kótu přeskočí (nebo ji nakreslí červeně jako
neplatnou, aby šla smazat); kresbu jednotlivých prvků pohledu obalit zachycením chyby.

**28-2 | dimension/types.ts:19–24 (`OutlineRef.edge`, `vertex`) | A | nízký | podezření**
Kóty k hranám desek, otvorů v deskách a 2D kresby odkazují pořadovým číslem hrany nebo rohu. Když se obrys
změní beze změny počtu bodů (jiné pořadí po normalizaci, přepočet desky vázané na místnost), kóta zůstane
„platná“, ale měří jinou hranu. Při změně počtu bodů se kóty smažou (`slab/link.ts`), při jiném pořadí ne.
Stejný vzorec jako 19-3 a 25-1. Návrh: po přepočtu obrysu hranu najít podle polohy, ne podle čísla.

**28-3 | constraints/locks.ts proti level-dim / section-dim (`locked`) | B | nízký | jisté**
Slovo „zamčeno“ znamená u kót dvě různé věci: u kóty v půdorysu je zámek omezení modelu (změna, která by
hodnotu porušila, se odmítne – základ 28), u výškových kót a kót v řezu jen zákaz kótu posunout nebo přepsat.
Společný řešič zámků zná jen kóty půdorysu. Uživatel, který zamkne kótu v řezu, čeká, že drží rozměr.
Návrh: buď zámek v řezu pojmenovat jinak („připnuto“), nebo ho zapojit do řešiče zámků.

## Bez nálezů

`types.ts`, `measure.ts` (kromě 28-1), `pair.ts`, `format.ts`, `layout.ts`, `layout-text.ts`, `text-shift.ts`,
`opening-text.ts`, `marker.ts`, `radial.ts`, `arc-dim.ts`, `align.ts`, `temporary.ts`, `outline-temp.ts`,
`outline-pick.ts`, `whole-wall.ts`, `draw.ts`. Pero, barvu a typ čáry bere kresba z funkce grafiky a z nastavení
kót ve stylu.
