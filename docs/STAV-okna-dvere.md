# Stav – okna a dveře (etapa 4)

Zadání: `docs/katalog-okna-dvere.md` (rozhodnutí a fáze), rozbor jiných programů `docs/okna-dvere-rozbor.md`.
Scéna `?ukazka=okna-dvere` (i s `&3d`).

## Hotovo

### F1 jádro (2026-11-29)

- Okno / dveře = výplň otvoru `opening.fill` = { typ, strana otvírání, zrcadlení }; typy `model.windowTypes`
  (IfcWindowType / IfcDoorType, značka O1 / D1, kopie šablony s odkazem `library` – základ 21). Migrace 51 → 52
  (prázdné typy + Výpis oken a dveří).
- Mřížka polí `panel-grid/` (základ 18 – nezná okno): strom dělení sloupce / řady, velikosti mm nebo zbytek,
  šířka sloupku (jako rám / 0 = štulp), pole s otevíráním (11 druhů ČSN EN 12519), závěsy, výplň; rozložení,
  dělení, sloučení, zrcadlení, popis textem.
- Šablony (`window/templates.ts`): 9 oken (jednokřídlé, dvoukřídlé se sloupkem, se štulpem, trojdílné
  s nadsvětlíkem, pevné, francouzské se zábradlím, půlkruhové, kulaté, šikmé) a 8 dveří (balkonové, HS portál,
  jednokřídlé plné, prosklené, s nadsvětlíkem, s bočním světlíkem, dvoukřídlé, posuvné, vchodové).
- Tvar (rovný, půlkruh, segment, šikmý, kruh), osazení v tloušťce (střed / vnější líc / líc jádra / vnitřní
  líc + odsazení), ostění vně a uvnitř (rovné / zalomené / šikmé, vlevo / vpravo / nahoře), parapety, práh,
  zábradlí, vlastnosti Pset.
- Výřez ve stěně podle tvaru a ostění: půdorys (`window/plan-gaps.ts` – vrstvy se přeruší a vrátí se ozuby
  a klíny), 3D a řez (`opening/cutters.ts` – svislé hranoly po pásech, oblouk a šikmé nadpraží schodovitě).
- Příkazy `window.place`, `opening.setFill / removeFill / flipFill`, `windowType.create / update / duplicate /
  delete / splitPanel / mergePanel / setPanel / setSplit / setGrid / resetGrid / copyGrid`; rozměr instance
  určuje typ (`opening.update` šířku okna odmítne). Dotazy `window.list`, `windowType.list` (i pole s cestami),
  `windowTemplate.list`; `opening.list` vrací `fill`. Výkaz zdroj `windows` + „Výpis oken a dveří“.
  AI scénář `ai/scenario-windows.test.ts`.

### F2 kresba (2026-11-29)

- Půdorys (`window/plan-draw.ts`, `plan-marks.ts`) ve třech podrobnostech, pera a barva z funkce grafiky
  otvoru: rám, sloupky, sklo, profily křídel (jemná), parapety, dveřní křídlo s obloukem otvírání do strany
  otvírání, posuvné křídlo se šipkou, zábradlí, popis (značka, š/v, P parapet) od střední podrobnosti.
  Okno mimo rovinu řezu zůstává čárkovaným obrysem otvoru.
- 3D (`window/solids.ts`, sandbox `view3d/fill-solids-3d.ts`): rám, sloupky, křídla, průhledné sklo, dveřní
  křídlo, parapety, práh, zábradlí; klik ve 3D vybere okno (otvor).
- Pohled / řez (`window/section-proj.ts`): okno natočené k pohledu = pohledové plochy rámu, křídel a skla;
  otvor ve fasádě má tvar okna (oblouk, kruh).

## Rozhodl Code (k potvrzení)

1. Okno není samostatný prvek, ale výplň otvoru (důvod: otvor už umí posun, kopie, skupiny, výběr, kóty,
   podlahu pod dveřmi). V IFC se vyexportuje jako IfcWindow / IfcDoor (F4).
2. Rozměr okna je v typu (rozhodnutí 2: instance = poloha, parapet, stav); jiný rozměr = Duplikovat typ.
3. Mřížka a závěsy se ukládají při pohledu ze strany otvírání (zevnitř); levé / pravé podle ČSN EN 12519.
4. Výchozí strana otvírání = líc blíž ke středu stěn podlaží (u obvodové stěny dovnitř).
5. Popis okna v půdorysu se kreslí od střední podrobnosti (Studie = hrubá bez popisu, Projekt = s popisem);
   samostatný vypínač ve stylu zatím není.
6. Šikmé a zalomené nadpraží a oblouk se ve 3D a řezu vyřezávají schodovitě po pásech (3D jádro řeže svislými
   hranoly); půdorys je přesný.
7. Parapety se zapouštějí 20 mm do ostění na každé straně; vnější parapet = plech pod rámem.
8. Balkonové dveře a HS portál jsou dveře (IfcDoor), ve výpisu mezi dveřmi.

## Otevřené

- F3 rozhraní (nástroj, info box Instance / Typ, editor se 3D náhledem, záložka v editoru typů), F4 IFC,
  okna v ukázkovém domě.
- Popis okna ve stylu zapínat zvlášť (skupina anotací); okno nad rovinou řezu kreslit i s rámem čárkovaně.
- Značky otvírání (trojúhelníky) ve fasádě; řez rámem v řezu (dnes pohledové plochy).
- Později podle katalogu část 8 (střešní okno, šambrány, příčky ve skle, stínění…).
