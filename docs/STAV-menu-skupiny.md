# STAV – menu skupiny a pracovní desky (maketa var. A)

Zadání `docs/maketa-menu-skupiny.md` (varianta A), za přepínačem `?flags=menu-skupiny`, ukázka
`?ukazka=menu-skupiny`, nápověda `napoveda/prvky/menu-skupiny.md`, e2e `apps/web/e2e/menu-skupiny.spec.ts`,
scénář AI `packages/core/src/ai/scenario-menu-skupiny.test.ts`.

## Maketa × program

| Obrazovka makety | Prvek | Program | Shoda |
|---|---|---|---|
| A1 | Info box skupiny › Prvky skupiny (4 řádky, „další N“, rozměr) | `MemberList` v `GroupInfo` | ano |
| A1 | Klik na řádek = výběr prvku bez otevření úprav | `selectIds` | ano |
| A2 | Řádek „‹ Skupina název“ nad vlastnostmi prvku, Esc zpět | `BackToGroup`, `backToGroup` v klávesnici | ano |
| A2 | Karta Úprava skupiny v liště (název, Přidat, Odebrat, Zrušit, Hotovo) | `GroupEditCard` v `CommandRow`, plovoucí lišta skrytá | ano |
| A2 | Štítek okna „Úprava skupiny: název“ | `.vlm` v `PlanWindow` | ano |
| A2 | Info box v režimu bez výběru: název, „úprava skupiny · N prvků“, celý seznam, hint | `editHeading`, `EditModeInfo` | ano |
| Okolí | Šedé plné okolí v půdorysu, řezu a 3D | `drawEdited` + `--edit-rest*`, `editedSolids(grey)` | ano (viz Rozhodl Code 1) |
| DeskaVeSkupine | Hlavička desky (značka, „ve skupině · N kusy“) | `WorktopMenu` | ano |
| DeskaSekce | Pět sekcí se souhrnem, otevřené Spoje | `WorktopMenu` (`.sr`/`.so`) | ano; Rohy jen text (Rozhodl Code 2) |
| DeskaSpoj | Značka spoje s číslem u rohu / T | `JunctionMarks` (`.mk`) | ano (Rozhodl Code 3) |
| DeskaSpoj | Nabídka 4 voleb (u T 2), jeden krok Zpět | `MarkMenu` → `worktop.setJunction` | ano |
| Stavový řádek | Nápověda v režimu úprav | `groupHint` | ano |

## Rozhodl Code

1. Hrany šedého okolí ve 3D kreslí stávající obrys hran (barva hran se nemění), výplň je `--edit-rest`.
2. Sekce Rohy ukazuje jen souhrn a odkaz na příkaz `worktop.setCorners`: UI pro zaoblení rohů desky zatím není
   a jeho návrh maketa neřeší.
3. Značka spoje je HTML kroužek nad plátnem (jako palety a karty u kurzoru), ne kresba v plátně – klik
   a nabídka bez zásahu do výběru na plátně. U pravého okraje výřezu se nabídka otevírá doleva.
