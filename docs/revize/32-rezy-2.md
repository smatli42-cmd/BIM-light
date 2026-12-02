# 32 – Řezy a pohledy, 2. část (značka řezu, zakrývání, výběr, přichytávání, průmět)

Rozsah: `packages/core/src/section/`, soubory `mark` až `visible` – 23 souborů (z toho 8 testů; 3 migrace
jsou v části 03). Celá složka má 72 testů. Cesty jsou od `packages/core/src/`.

Jak jsem část četl: data (`types.ts`), výběr viditelných prvků (`visible.ts`) a zakrývání hran (`occlude.ts`)
řádek po řádku; průmět prvků, výběr a přichytávání v řezu (`projection.ts`, `pick.ts`, `snap.ts`, `stairs.ts`,
`surface-depth.ts`, `storey-levels.ts`, `mark.ts`, `pieces.ts`, `presets.ts`) na stavbu, mezipaměti a pevné
hodnoty grafiky.

## Nálezy

**32-1 | section/visible.ts:46–75 (`sectionElements`) | C | nízký | jisté**
Když je v řezu některá stěna nebo otvor skrytý, vytvoří se pro kresbu upravená kopie modelu (bez skrytých
stěn, jejich napojení a otvorů). Protože řada mezipamětí je klíčovaná objektem `Model` (11-2, 12-1, 20-1),
všechny se pro tuhle kopii počítají znovu při každém překreslení řezu. Návrh: skryté prvky předávat jako
množinu „nepřítomných“ (mechanismus `absent` už napojení stěn má, `junction/absent.ts`), ne novým modelem.

**32-2 | section/pick.ts:60, section/snap.ts:47 | C | nízký | jisté**
Mezipaměti tvarů pro výběr a hran pro přichytávání v řezu jsou klíčované celým modelem – stejný vzorec jako
11-2; při tažení v řezu se zahodí každým náhledem.

**32-3 | section/mark.ts:54, 75 | B | nízký | jisté**
Značka řezu v půdorysu má typ čáry zapsaný pevně na dvou místech – součást nálezu 30-1. U značky řezu je to
citelnější: norma kreslí čáru řezu čerchovaně a tloušťku / typ by měl určovat styl.

## Bez nálezů

`types.ts` (značky A, B… AA, pohledy 1–4), `presets.ts`, `pieces.ts`, `projection.ts`, `occlude.ts`
(zakrývání úseček s předvýběrem podle obálky), `pick.ts`, `snap.ts`, `stairs.ts`, `storey-levels.ts`,
`surface-depth.ts`, `visible.ts` (kromě 32-1), `mark.ts` (kromě 32-3).
