# Stav – podhledy

Návrh `docs/navrh-podhledy.md` a maketa `docs/navrh-podhledy/index.html` (schváleno uživatelem 26. 12. 2026).
P1 a P2 schválil uživatel 27. 12. 2026, jsou v programu natrvalo bez přepínače. Ukázky `podhledy` (byt před podhledem) a `podhledy-rovne` (tři podhledy s řezem).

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

## Zbývá

P3 až P11 podle návrhu (kapitola 9); pohled na strop jde před P5 a ostrůvek s krčkem do P4 (pokyn uživatele 27. 12. 2026). Do P5 v panelu chybí přepínač Přidat / Nastavit, další předlohy a Uložit jako
předlohu, do P6 výkres podhledů, do P8 výpis. Typy podhledů zatím nemají kartu v Editoru typů, jen příkazy a pole Rošt.

## Rozhodl Code

Body 1–11 (P1 a P2) schválil uživatel 27. 12. 2026.

1. **Výška bez podhledu (P2).** Místnost bez podhledu pod nosnou deskou má výšku ke spodnímu líci desky, dřív výšku
   podlaží. Změní se objem a výměra malby. Platí jen pro místnost bez zadané výšky; rozhoduje nejnižší deska, která
   kryje aspoň polovinu místnosti.
2. **Razítko:** výška se píše v mm („sv. v. 2 650“, dřív „2,65 m“), u více výšek rozsah. U místnosti s podhledem je za
   plochou vždy (volba *Světlá výška u podhledu*). Maketa ji píše i bez podhledu; tam zůstalo výchozí razítko beze změny.
3. Klik do místnosti, která podhled má, ho vybere a druhý nezaloží. Kde se překrývají vlastní obrysy, platí nižší.
4. Smazaná místnost nechá podhled na místě s vlastním obrysem a ohlásí to. Totéž udělá kopie bez místnosti.
5. **Rošt** v panelu mění typ, tedy všechny podhledy téhož typu; poznámka se ukáže, jen když je jich víc.
6. **Půdorys** kreslí čárkovaně jen okraj, který nejde podél stěny. **Řez** má desku, ve střední a vysoké podrobnosti i
   rošt se závěsy a výšku v rámečku. Čelo u volného okraje přijde s P3.
7. Oblouk vlastního obrysu se ukládá jako lomená čára po 5°.
8. **Skříň „ke stropu“** pod částečným podhledem bere nejmenší výšku místnosti.
9. **IFC:** podhled je IfcCovering CEILING. FinishCeilingHeight má jen místnost s podhledem, výšku ke konstrukci každá.
10. Podhled zatím nejde do skupiny.
11. **Proti maketě navíc:** čtyři tvary vlastního obrysu, panel pro víc vybraných podhledů a odkaz z místnosti.
