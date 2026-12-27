# Stav – podhledy

Návrh `docs/navrh-podhledy.md` a maketa `docs/navrh-podhledy/index.html` (schváleno uživatelem 26. 12. 2026).
P1, P2 a P3 schválil uživatel 27. 12. 2026, jsou v programu natrvalo bez přepínače. P4 je za přepínačem
`?flags=podhledy-hrany`.
Ukázky `podhledy` (byt před podhledem), `podhledy-rovne` (tři podhledy s řezem), `podhledy-urovne` (obývací pokoj
z makety), `podhledy-hrany` (týž s LED a záclonovým kaslíkem) a `podhledy-ostruvek` (zaoblený ostrůvek podle náčrtu).

## Hotovo

### P1 a P2 – rovný podhled a světlá výška (2026-12-26, schváleno 27. 12. 2026)

- **Data** (formát 179): `ceilings` (obrys podle místnosti, nebo vlastní; zadaná výška od podlahy, nebo pod stropem) a
  `ceilingTypes` (skladba, rošt, tmelení; PO1–PO7 z knihovny). Úrovně, hrany a zařízení přibudou jako další pole.
- **Jeden výpočet** `ceiling/solve.ts` (tvar a výška) a `ceiling/zones.ts` (výšky místnosti). Berou z nich kresba, 3D,
  razítko, objem, povrchy, výkres obkladu, skříň „ke stropu“ i IFC.
- **Příkazy** `ceiling.create / update / setOutline / delete`, `ceilingType.create / update / duplicate / delete /
  purgeUnused`; **dotazy** `ceiling.list / get / check`, `ceilingType.list`, `room.clearHeight`.
- **Rozhraní:** nástroj Podhled, panel podle makety (`apps/web/src/ui/ceiling/`), výběr v půdorysu, řezu a 3D, světlá
  výška v info boxu místnosti.
- **Kontrola rozdílu (2026-12-26):** chyba (malba ve 3D po změně výšky) a dvě rizika (svislý posun mimo meze, díly
  stropu pod částečným podhledem) opravené, testy `ceiling/revize.test.ts` a `scene-rooms-podhled.test.ts`.
- **Testy:** `ceiling/ceiling-p1.test.ts`, `ceiling/clear-height-p2.test.ts`, `ai/scenario-podhledy.test.ts`,
  `ifc/ceiling.test.ts`, `ceiling-tool.test.ts`, `ceiling-panel.test.tsx`, `apps/web/e2e/podhledy.spec.ts`.

### P3 – úrovně a rovná čela (schváleno 27. 12. 2026)

- **Data** (formát 181): `Ceiling.levels` – druh, název, tvar (pás se šířkou, nebo vlastní obrys), výška, skladba.
  Čela se neukládají, počítá je `ceiling/edges.ts`; berou z nich půdorys, řez, 3D, výměry i IFC.
- **Příkazy** `ceiling.addLevel / updateLevel / moveLevel / deleteLevel / orderLevel`; `ceiling.get` vrací úrovně, hrany a
  stoly pod podhledem.
- **Rozhraní:** seznam úrovní, Přidat úroveň, stránka úrovně, hrany (`ui/ceiling/Levels.tsx`); přidání a tah
  v půdorysu (`select/level-add.ts`, `level-ops.ts`), přichycení v jádru (`ceiling/level-snap.ts`).
- **Z P1:** vodorovný posun podhledu vázaného na místnost program ohlásí.
- **Testy:** `ceiling/levels-p3.test.ts`, `ceiling/level-snap.test.ts`, `ceiling-level.test.ts` a doplněné scénář AI,
  panel, IFC, ukázky a e2e.

### P4 – tvary hran, kaslíky a zaoblený ostrůvek (2026-12-27, náhled `podhledy-p4`, čeká na schválení)

- **Data** (formát 184): `ceilingEdgeTypes` (tvar a míry, LED jako u nábytku, vlastní profil z `profiles`),
  `Ceiling.edges` a `wallEdges` (který tvar kde, celá hranice nebo úsek), `bulges` a `radius` u obrysů.
- **Jeden výpočet** `ceiling/edges.ts` (s `edge-chain.ts`, `edge-profile.ts`, `edge-bodies.ts`); berou z něj půdorys, řez,
  3D, výměry i IFC. Zaoblení a soustředné odsazení je v `ceiling/ring.ts`.
- **Příkazy** `ceiling.setEdge / setWallEdge`, `ceilingEdgeType.create / update / duplicate / delete / purgeUnused`; `radius` a
  `bulges` u `ceiling.create / setOutline / addLevel / updateLevel`. **Dotazy** `ceiling.get` (hrany, stěny, LED),
  `ceilingEdgeType.list`.
- **Rozhraní:** stránka hrany a stěny (`ui/ceiling/EdgePage.tsx`), klik na hranu v půdorysu (`select/edge-ops.ts`),
  Poloměr rohu a Hrana dokola u úrovně.
- **Kontrola rozdílu (2026-12-27):** dvě chyby (kaslík u rozdělené a sloučené stěny), tři rizika a dvě drobnosti; opravené,
  testy v `edges-p4-scope.test.ts`, `ceiling-edge.test.ts` a `edge-page.test.tsx`. Zůstala rada „Dejte sem záclonový
  kaslík“ v hlášce u okna i bez přepínače, zmizí jeho zapnutím.
- **Za řezem a v pohledu** (oprava 27. 12. 2026) se kreslí průmět skutečných těles (`ceiling/edge-view.ts`), nad přesahem
  kaslíku je volná mezera. Platí i pro rovná čela z P3: bližší čelo zakryje vzdálenější a deska s čelem nemá spáru.
- **Testy:** `ceiling/edges-p4.test.ts`, `edges-p4-draw.test.ts`, `edges-p4-view.test.ts`, `edges-p4-scope.test.ts`, `edge-page.test.tsx`, `ceiling-edge.test.ts` a doplněné
  scénář AI, IFC, ukázky a e2e.

## Zbývá

P5 až P11 podle návrhu (kapitola 9); pohled na strop jde před P5 (pokyn uživatele 27. 12. 2026). Velký řez s kótami na
stránce hrany přijde s P5. Do P5 v panelu chybí přepínač Přidat / Nastavit, předlohy s úrovněmi a Uložit jako
předlohu, do P6 výkres podhledů, do P8 výpis. Typy podhledů zatím nemají kartu v Editoru typů, jen příkazy a pole Rošt.

## Rozhodl Code

Body 1–11 (P1 a P2) i 12–20 (P3) schválil uživatel 27. 12. 2026. Body 21–33 (P4) čekají na potvrzení.

1. **Výška bez podhledu (P2).** Místnost bez podhledu pod nosnou deskou má výšku ke spodnímu líci desky, dřív výšku
   podlaží. Změní se objem a výměra malby. Platí jen pro místnost bez zadané výšky; rozhoduje nejnižší deska, která
   kryje aspoň polovinu místnosti.
2. **Razítko:** výška se píše v mm („sv. v. 2 650“, dřív „2,65 m“), u více výšek rozsah. U místnosti s podhledem je za
   plochou vždy (volba *Světlá výška u podhledu*). Maketa ji píše i bez podhledu; tam zůstalo výchozí razítko beze změny.
3. Klik do místnosti, která podhled má, ho vybere a druhý nezaloží. Kde se překrývají vlastní obrysy, platí nižší.
4. Smazaná místnost nechá podhled na místě s vlastním obrysem a ohlásí to. Totéž udělá kopie bez místnosti.
5. **Rošt** v panelu mění typ, tedy všechny podhledy téhož typu; poznámka se ukáže, jen když je jich víc.
6. **Půdorys** kreslí čárkovaně jen okraj, který nejde podél stěny. **Řez** má desku, ve střední a vysoké podrobnosti i
   rošt se závěsy a výšku v rámečku.
7. Oblouk vlastního obrysu se ukládá jako lomená čára po 5° (od P4 neplatí, viz bod 21).
8. **Skříň „ke stropu“** pod částečným podhledem bere nejmenší výšku místnosti.
9. **IFC:** podhled je IfcCovering CEILING. FinishCeilingHeight má jen místnost s podhledem, výšku ke konstrukci každá.
10. Podhled zatím nejde do skupiny.
11. **Proti maketě navíc:** čtyři tvary vlastního obrysu, panel pro víc vybraných podhledů a odkaz z místnosti.
12. **P3, čísla makety:** 18,84 / 8,70 / 5,40 / 1,62 m² platí i se záclonovým kaslíkem 200 mm u oken, který přijde s P4.
    Bez něj má celá místnost 20,08 / 8,90 / 5,40 / 1,62 m² (dohromady 36,00).
13. **P3, dlaždice úrovní** jsou v části *Přidat úroveň* pod seznamem úrovní; s P5 přejdou pod přepínač Přidat. *Tvar z AI*
    přijde s P11.
14. **P3, vlastní obrys** se kreslí po bodech (maketa pokládá obdélník). Rohem obdélníkové úrovně se mění rozměr.
15. **P3, čelo** visí na nižší úrovni a sahá k vyšší, u volného okraje ke stropu. Malba čel se zatím nepočítá.
16. **P3, stěny:** úroveň ležící na stěně jde při posunu stěny stranou s ní, ostatní stojí. Celá místnost bere všechny.
17. **P3, pořadí:** později přidaná úroveň překrývá dřívější, pás je pod ostatními. Změní ho jen příkaz
    `ceiling.orderLevel`. Úroveň bez viditelné plochy hlásí kontrola.
18. **P3, klik:** u vybraného podhledu má jeho úroveň přednost před nábytkem pod ní; základní plocha jen před deskou.
19. **P3, IFC:** úrovně i čela jsou v jednom IfcCovering, rozdělení přijde s P8. Do té doby se zapisuje jen základní skladba,
    jiná skladba úrovně v IFC chybí.
20. **P3, otočení místnosti:** úrovně se otočí nebo zrcadlí s ní, jsou-li ve výběru všechny její stěny.
21. **P4, oblouky** se ukládají jako oblouky, kruh jako čtyři. Obrys s oblouky mění velikost jen rovnoměrně, jinak by
    z kruhu byla elipsa. Poloměr rohu je jedno číslo pro celý obrys.
22. **P4, míry patří tvaru** (jako typ v Revitu): změní se u všech hran, které ho mají. *Jiné míry jen tady* udělá kopii.
    Pole *Druh* se ukáže, až když je tvarů stejného druhu víc.
23. **P4, úsek** je část hranice mezi dvěma ostrými rohy; zaoblený roh ji nedělí. Druhý klik na tutéž hranu vezme jen úsek.
24. **P4, U stěny:** panel má samostatný seznam všech stěn místnosti; maketa ukazuje jen ty s kaslíkem. Rovné čelo a zatmelení ke
    stěně jsou výchozí a neukládají se.
25. **P4, světové strany** stěn počítají se severem nahoře, natočení projektu zatím neberou.
26. **P4, záclona** se v kaslíku nekreslí, jen kolejnice. Kužel světla je jen v obrázcích panelu, v řezu je LED pásek.
27. **P4, vlastní profil** začíná vzorovou římsou a natáhne se na šířku a výšku čela.
28. **P4, ostrůvek pod holým stropem** je podhled s vlastním obrysem; krček jde až ke stropu.
29. **P4, půdorys:** krček čárkovaně, LED pásek oranžově. Barvu a pero mění funkce grafiky jako u ostatních čar.
30. **P4, kontrola navíc:** kaslík hlubší, než je úroveň široká.
31. **P4, smazaný tvar** hrany nechá hranám, které ho měly, rovné čelo.
32. **P4, Koš a Delete** na stránce hrany ji vrátí na rovné čelo, úroveň ani podhled nesmaže.
33. **P4, sloučené stěny:** když měla kaslík jen jedna, má ho pak celá sloučená stěna; rozdíl drží zbylá stěna.
