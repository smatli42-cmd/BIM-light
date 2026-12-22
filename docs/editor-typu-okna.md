# Editor typů – Okna a dveře (varianta A): stav a rozhodnutí

Zadání `docs/maketa-editor-typu.md`, varianta A. Schváleno a zapnuto natrvalo 2026-12-22 (starý formulář typů
oken a dveří smazán), ukázka `?ukazka=editor-typu-okna`. Změny jdou dnešními příkazy `windowType.*`; formát dat beze
změny. První část = celé okno kromě úpravy členění v náhledu a změny info panelu.

## Kde co je

- `apps/web/src/ui/type-editor/shell/` – kostra pro všechny druhy typů: seznam, hlava, pruh s počtem, náhled, přepis
  kóty, sekce. O druhu typu nic neví, dostane `TypeView`, `TypeSection` a `DimField` (`types.ts`).
- `apps/web/src/ui/type-editor/window-types/` – obsah pro okna a dveře. Tabulka „pole × klíč míry × pohled“ je
  `fields.ts`, věty pod náhled `help.ts`, souhrny `summary.ts`, sekce `sec-*.tsx`.
- `apps/web/src/ui/window-picture/` – kresby z dat typu (pohled, půdorys, řez, řez střechou, 3D, dlaždice).
- `apps/web/src/ui/field-picture/` – společné s panelem trámů; přibylo `box-order.ts` (přesné pořadí kvádrů).

## Rozhodl Code (k potvrzení)

1. **Šikmé ostění** jde vždy až k rámu, pole hloubky má jen zalomené (0 = k rámu). Bezrámové okno tvar ostění
   nepoužívá, místo voleb je věta.
2. **Dveře** v náhledu nemají spodní rám ani spáru u podlahy (jako jádro); vnitřní se kreslí v příčce 140 mm.
3. **Zvenku** je pohled zrcadlově, s vnějším parapetem a bez okenní kliky. V půdorysu a řezu přepínač strany
   vrátí Pohled.
4. **Záložka náhledu** se přepne i otevřením sekce; klik na díl sekci otevře bez přepnutí pohledu.
5. **Nabídka Nový** má všechny šablony programu (maketa 18, program 33 – hlavně rozměry střešních oken).
6. **Rozměrový kód** střešního okna vyplní i šířku a výšku otvoru (rám + 2 × spára); vlastní kód je jen text.
   Seznam ukazuje u střešního okna rozměr rámu.
7. **Vybrat kusy** okno nezavře, tlačítko pak ukazuje „Kusy vybrané“. Bez vybraných kusů je první volba kopie
   šedá s důvodem.
8. **Barva rámu**: šest pojmenovaných odstínů a vlastní; materiál a kód mají „Jiný…“ s textem. Nabídka klik podle
   druhu (okno / dveře), nastavená hodnota se ukáže vždy.
9. **Rozepsaná hodnota** se kreslí zkušebním během příkazu; nepovolená nechá poslední správný obrázek.
10. **Míra, kterou typ nepoužívá** (tloušťka plného křídla u prosklených dveří, závěsy kyvného okna), má pod polem
    větu proč a v náhledu se nezvýrazní.
11. **Ctrl+Z** v okně nevrátí nic staršího než jeho otevření; při psaní v poli vrací text pole.
12. **Tlačítko Hotovo a přepínač ⇄** v okně nejsou (změny platí hned); dovnitř grafického editoru vede *Upravit
    členění…*. Druhy typů, které se nevejdou do hlavy, jsou pod *Další ▾*.
13. **3D tvarovaných oken** (oblouk, kruh, šikmé) řadí plochy po kouscích, na hraně oblouku může být drobný zub;
    obdélníková okna jsou přesně.
14. **Zámek a samozavírač** jsou i u oken (dnešní formulář je tam také má).
15. **Popisky…** otevře výchozí typ popisky okna (*window.tag*) nebo dveří (*door.tag*) v editoru popisek.

## Pro 2. část (členění v náhledu, info panel)

- `picParts(t)` v `window-picture/parts.ts` vrací obrysy polí, sloupků a dělení s cestou `path` v mřížce – stejnou,
  jakou berou `windowType.splitPanel`, `setPanel`, `setSplit`. U pohledu zvenku je mřížka zrcadlená.
- Kóty dílů mají klíče `cols` / `rows`; přepis přidej do `dimField` ve `WindowShell.tsx` (dnes klik otevře sekci).
- Souhrn a tlačítko do grafického editoru jsou v `sec-grid.tsx`; ten soubor se celý nahradí.
- Kresby `elevation`, `plan`, `section` jdou použít i jako náhled info panelu; klíče polí drží `fields.ts`.
- Klávesy bez fokusu (pole nebo karta zmizely) předává oknu `shell/stray-keys.ts`; jinak by šly do půdorysu za oknem
  (Delete by smazal vybrané prvky). Nástroje členění v náhledu ať klávesy berou uvnitř `.type-editor-dialog`.
