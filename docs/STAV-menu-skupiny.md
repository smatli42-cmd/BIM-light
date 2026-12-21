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

## S1 – Seskupit nad nábytkem dělá sestavu (`?flags=sestava-seskupit`, návrh `docs/navrh-skupina-sestava.md`)

Akceptační list:

1. V ukázce kliknu na poloostrov › Upravit v editoru → otevře se editor sestavy.
2. Info box sestavy: nahoře Upravit v editoru, pod ním Členové sestavy; klik na řádek vybere kus a nahoře je
   „‹ Sestava A… Poloostrov…“; ten řádek nebo Esc vrátí výběr na sestavu.
3. Vyberu jen skříňky (K9) a Ctrl+G → okno „Vznikne sestava nábytku A…“, Enter založí sestavu (ne skupinu).
4. Skupina ze samého nábytku má nahoře Převést na sestavu → je z ní sestava se stejným názvem, vybraná.
5. AI: `group.create` nad samým nábytkem odmítne s návodem na `assembly.create`; `group.toAssembly`;
   dotaz `selection.wholeKind` řekne, co Seskupit udělá.

Rozhodl Code (S1):

1. Ukázkový přepínač `ukazka-prepinace` smazán – limit 5 přepínačů, uvolnil místo pro `sestava-seskupit`.
2. Jádro má výchozí staré chování; odmítnutí nábytku v `group.create` jen s parametrem
   `furnitureAsAssembly: true`, který web posílá se zapnutým přepínačem. Při schválení se výchozí otočí.
3. V ukázce `menu-skupiny` je poloostrov sestava (`group.toAssembly`) a skupina je „Kuchyň do L“ (zdi + skříně
   kuchyně), aby karta Úprava skupiny měla na čem běžet.
4. Se zapnutým přepínačem se v info boxu sestavy skryje starý seznam dílů a tlačítko Upravit sestavu
   (nahradí je Členové sestavy a Upravit v editoru).
5. Výběr s kusem, který už je v sestavě, nebo se společným dílem, nebo nábytek na víc podlažích → skupina
   (sloučení sestav je až další etapa).
6. Převod propojené kopie skupiny ji odpojí (poznámka ve výsledku); typ skupiny zmizí, jen když nemá jiné kopie.

## S3 – Pracovní deska v editoru sestavy (`?flags=sestava-seskupit`, pokyn uživatele 2026-12-21)

Akceptační list:

1. Ukázka menu-skupiny: poloostrov › Upravit v editoru › Ctrl+klik vyberu skříňky › + Pracovní deska → deska
   je v půdorysu, pohledu i 3D editoru a po zavření editoru v projektu.
2. Bez výběru skříněk + Pracovní deska → deska nad spodní řadou sestavy.
3. Klik na desku v editoru → detail s menu desky (pět sekcí) a Smazat desku; v půdorysu editoru značky spojů,
   klik na značku nabídne volbu spoje (jeden krok Zpět).
4. V projektu klik na desku → info box se souhrnem a nahoře Upravit v editoru → editor s vybranou deskou.
5. AI: `assembly.list` vrací `worktopIds` sestavy; desku dělá `worktop.create` jako dřív.

Rozhodl Code (S3):

1. Se zapnutým přepínačem se v projektu skryjí značky spojů a menu desky; úpravy desky jsou jen v editoru.
2. Deska mimo sestavu (skříňky v žádné sestavě): tlačítko „Seskupit a upravit v editoru“ založí sestavu ze
   skříněk pod deskou a otevře editor – jako Upravit skupinu v Revitu / Archicadu, které chtějí skupinu.
3. V editoru Ctrl / Shift + klik přidá nebo ubere kus (i ve 3D), Ctrl+A vybere vše, Esc zruší; prostý klik vybere
   jeden. Zvýrazněné jsou všechny vybrané kusy (kresba, štítky, 3D, náhled okna, stavový řádek „Vybráno N“).
4. Výběr oknem v pohledech editoru jako v projektu (standard-rucni-kresleni 2.7a): zleva celé kusy, zprava
   i protnuté, Shift přidá, Ctrl ubere. Okno bere kusy a společné díly, ne desky; s víc vybranými nejsou úchopy.
5. V půdorysu s Ctrl / Shift vyhraje kus pod deskou (deska jde vybrat bez klávesy); v čele vyhraje kus kreslený
   čelem před obrysem kusu za ním (rameno T viděné z boku).
6. Deska jde přes souvislou řadu: je-li mezi vybranými nevybraná skříňka, deska nevznikne a hláška ji jmenuje
   (Archicad / Revit také nedělají desku přes mezeru potichu).

## Schváleno 2026-12-21

Uživatel (přes koordinátora, 2026-12-21): „S1 + S3 je OK“ – schvalovalo se najednou s menu skupiny na odkazu
`?flags=menu-skupiny,sestava-seskupit&ukazka=menu-skupiny`. Oba přepínače (`menu-skupiny`, `sestava-seskupit`)
jsou zapnuté natrvalo a z kódu smazané; `?flags=` s těmito názvy už nic nedělá.

Provedeno při zapnutí:

1. **Výchozí v jádře otočen** (Rozhodl Code S1 bod 2): `group.create` nad samým nábytkem vždy odmítne s návodem
   na `assembly.create`; parametr `furnitureAsAssembly` zrušen. Testy a scény, které potřebují skupinu z nábytku,
   ji dostanou pomocníkem `furnitureGroup` (skupina se stěnou-kotvou, kotva se odebere); ukázka deska-spoje
   seskupuje poloostrov sestavou.
2. Zrušeno staré ovládání: lišta úprav skupiny, značky spojů desky v projektu (spoj se mění v editoru sestavy),
   pole desky v info boxu projektu (zůstává souhrn a Upravit v editoru) a seznam kusů sestavy v info boxu.
3. Seznam Prvky skupiny ukazuje zeď jako „Stěna <typ stěny>“ (dřív jen „Prvek“).
4. Doplněn test: převod propojené kopie skupiny na sestavu zachová typ skupiny pro další kopie.

## S2 – Sestava ve skupině a sloučení sestav (náhled `nahledy/sestava-ve-skupine`, návrh kap. 3.5, 3.7, 3.9, 4)

Mění formát dat (`Group.memberIds` smí obsahovat id sestavy, `SCHEMA_VERSION` +1), proto náhled, ne přepínač.
Ukázka `?ukazka=sestava-ve-skupine`.

Akceptační list:

1. Zeď + kus sestavy A05 › Ctrl+G → skupina obsahuje zeď a celou sestavu; v seznamu Prvky skupiny řádek
   „Sestava A05 …“ (navrh-skupina-sestava 3.5).
2. Klik vybere celou skupinu (zvýrazněno vše), Tab → sestava, Tab → kus. Řádek sestavy v seznamu vybere sestavu,
   dvojklik na vybranou sestavu otevře editor sestavy (3.5, 3.7).
3. Propojená kopie skupiny má vlastní kopii sestavy se svou značkou; kus přidaný v editoru v jedné kopii se
   objeví i v druhé (3.5, Rozhodl Code 6).
4. Ctrl+G nad dvěma sestavami (nebo sestavou a volnými skříňkami) → dialog „Sloučí sestavy …“ → jedna sestava se
   značkou první, kusy přečíslované (A05.1…), společné díly a desky zůstanou (3.9, Rozhodl Code 7).
5. Deska přes skříňky ze dvou sestav → tlačítko „Sloučit sestavy A05 + A06 a upravit v editoru“ (Rozhodl Code 5).
6. Skupina ani kus jiné skupiny do sestavy nejde – hláška (kap. 4).
7. AI: `selection.wholeKind` vrátí druh a důvod pro sloučení, sestavu se zdí, sestavu ve skupině.
8. Rozpustit sestavu ve skupině → kusy zůstanou ve skupině.

Rozhodl Code (S2, podle Revitu – Assembly v Group):

1. Sloučení ponechá první vybranou sestavu (id, značku, název); vlastní kóty a odkazy výkresu druhé sestavy
   zaniknou s ní, její společné díly přejdou do výsledné sestavy s pevným rozsahem (geometrie se nehne).
2. Slučovat jde jen sestavy ve stejné skupině nebo mimo skupiny; kusy z různých skupin se odmítnou.
3. Skříňky ležící přímo ve skupině, ze kterých vznikne sestava: sestava je ve skupině nahradí. Skříňky z různých
   skupin sestavu neudělají.
4. Při propisu do propojených kopií si každá kopie nechá značku své sestavy; kusy se přečíslují.
5. Pořadí Tab: skupina → sestava → kus (Revit: Tab prochází od vnějšího celku dovnitř).
6. Rozpuštění sestavy ve skupině nechá kusy ve skupině; rozpuštění skupiny nechá sestavu celou.
7. Jediná sestava + Ctrl+G = skupina se sestavou (sestava se sama se sebou neslučuje).
8. Skupina v sestavě se odmítne (Revit: Assembly nesmí obsahovat Group).
9. Upravit skupinu: kus sestavy se přidá i odebere celou sestavou (jako klik na kus vybere celou sestavu); volná
   skříňka přidaná v editoru do sestavy ve skupině přibude do skupiny a propíše se do propojených kopií.
