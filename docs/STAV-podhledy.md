# Stav – podhledy

Návrh `docs/navrh-podhledy.md` a maketa `docs/navrh-podhledy/index.html` (schváleno uživatelem 26. 12. 2026).
P1 a P2 schválil uživatel 27. 12. 2026, jsou v programu natrvalo bez přepínače. P3 je za přepínačem `?flags=podhledy`.
Ukázky `podhledy` (byt před podhledem), `podhledy-rovne` (tři podhledy s řezem) a `podhledy-urovne` (obývací pokoj
z makety).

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

### P3 – úrovně a rovná čela (2026-12-27, náhled `podhledy-p3`, čeká na schválení)

- **Data** (formát 181): `Ceiling.levels` – druh, název, tvar (pás se šířkou, nebo vlastní obrys), výška, skladba.
  Čela se neukládají, počítá je `ceiling/edges.ts`; berou z nich půdorys, řez, 3D, výměry i IFC.
- **Příkazy** `ceiling.addLevel / updateLevel / moveLevel / deleteLevel / orderLevel`; `ceiling.get` vrací úrovně, hrany a
  stoly pod podhledem.
- **Rozhraní:** seznam úrovní, Přidat úroveň, stránka úrovně, hrany (`ui/ceiling/Levels.tsx`); přidání a tah
  v půdorysu (`select/level-add.ts`, `level-ops.ts`), přichycení v jádru (`ceiling/level-snap.ts`).
- **Z P1:** vodorovný posun podhledu vázaného na místnost program ohlásí.
- **Testy:** `ceiling/levels-p3.test.ts`, `ceiling/level-snap.test.ts`, `ceiling-level.test.ts` a doplněné scénář AI,
  panel, IFC, ukázky a e2e.

## Zbývá

P4 až P11 podle návrhu (kapitola 9); pohled na strop jde před P5 a ostrůvek s krčkem do P4 (pokyn uživatele
27. 12. 2026). Do P5 v panelu chybí přepínač Přidat / Nastavit, předlohy s úrovněmi a Uložit jako
předlohu, do P6 výkres podhledů, do P8 výpis. Typy podhledů zatím nemají kartu v Editoru typů, jen příkazy a pole Rošt.

## Rozhodl Code

Body 1–11 (P1 a P2) schválil uživatel 27. 12. 2026. Body 12–20 (P3) čekají na potvrzení.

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
7. Oblouk vlastního obrysu se ukládá jako lomená čára po 5°.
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
