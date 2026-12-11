# Stav oblasti: výkresy (informace o projektu, Organizátor, výkresy s razítkem)

Schválený návrh: `docs/navrh-vykresove-listy.md` (2026-12-11, „Schvaluji, spusť V1“). Přepínač `?flags=vykresy`,
mění formát dat → náhled `nahledy/vykresy` (…/BIM-light/nahled/vykresy/).

## Etapy

| Etapa | Stav |
|---|---|
| V1 – informace o projektu | hotovo v náhledu `nahledy/vykresy`, čeká na schválení uživatelem |
| V2 – Organizátor a výkresy | nezačato (jen na pokyn) |
| V3 – vlastní razítko, výkres atypu skříně | nezačato |

## V1 – akceptační list (návrh 3.2, 3.9, 5)

1. Pravý panel má s `?flags=vykresy` sekci **⌂ Informace o projektu** hned pod Obsahem; bez přepínače není.
   → e2e `informace-o-projektu.spec.ts`.
2. Skupiny Projekt, Stavba, Investor a objednatel, Zpracovatel, Projektanti, Vlastník dokumentu, Prezentace se
   sbalují; popisek vlevo, pole vpravo, (i) = nápověda. → `commands/project/info.test.ts`, e2e.
3. Stupeň dokumentace je výběr (studie, DUR, DSP, DPZ, DPS, DSPS, vlastní…), datum je datum, adresy a parcelní
   čísla mají víc řádků. → `info.test.ts`, e2e.
4. Každé pole = jeden krok Zpět; `project.setInfo` vyplní víc polí jedním krokem; název projektu je
   `project.name`. → `info.test.ts`.
5. + Přidat pole, přejmenovat (klíč zůstane), přesunout, smazat. → `info.test.ts`, e2e.
6. Uložit / načíst kancelářský standard (JSON) – přenese jen Zpracovatel, Projektanti, Vlastník; totéž
   z šablony přes Převzít nastavení. → `project-info/standard.test.ts`, e2e.
7. AI: `project.info` dál vrací přehled a navíc skupiny polí; krok scénáře. → `ai/scenario-project-info.test.ts`.
8. Ukázka `?flags=vykresy&ukazka=informace-o-projektu` (vymyšlená data), nápověda `zaciname/informace-o-projektu`.

## Rozhodl Code (k potvrzení)

1. **Data:** `project.info` = `{ values: { klíč: text }, custom: [{ key, label, group, multiline? }] }`;
   název projektu zůstává v `project.name` (pole `projectName`). Prázdná hodnota se neukládá.
   `SCHEMA_VERSION` 87 → 88 (prázdný krok migrace, vývojová fáze).
2. **Kancelářský standard** = skupiny Zpracovatel, Projektanti a Vlastník dokumentu včetně jejich vlastních polí;
   načtení je nahradí celé (co standard nemá, se vymaže), ostatní skupiny nechá. Soubor `.biminfo.json`
   (`format: bim-light-project-info`). V převzetí ze šablony je to položka *Informace o projektu – kancelář
   a projektanti* v části „Pera, čáry a obecná nastavení“; šablona bez údajů kanceláře projekt nevymaže.
3. **Vlastní pole** dostane klíč `customN` (nebo zadaný AI); přidá se na konec skupiny s názvem „Nové pole“,
   který se hned označí k přepsání. Přesun = šipky mezi vlastními poli skupiny (pevná pole se nepřesouvají).
4. **Logo kanceláře odloženo:** program nemá úložiště obrázků (ani `Platform`, ani model). Přibude s editorem
   razítka (V3) jako obrázek v projektu; pole „logo“ zatím ve skupině Zpracovatel není.
5. Hodnota se zapisuje při opuštění pole (change), ne při každém písmenu – jedno pole = jeden krok Zpět.
6. Ardit „řádky oddělit ;“ se nepřevádí – import z Arditu program nemá; víceřádková pole jsou opravdu víc řádků.

## Souběh

Náhled nábytku (`nahledy/nabytek`) také zvyšuje `SCHEMA_VERSION`; co se sloučí do main druhé, zvýší o +1 znovu
(prázdný krok migrace + otisky v `persistence/vzory/otisky-migraci.json`).
