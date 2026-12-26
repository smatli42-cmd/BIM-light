# Výpis oken a výpis dveří s obrázkem

Zadání uživatele 2026-12-26: „chci výpis oken a dveří zvlášť a chci mít možnost zapnout obrázek, jak je ve výpisech
zvykem“. Ukázka `?ukazka=vypis-oken`, nápověda `docs/napoveda/prvky/vypis-oken-dveri.md`.

## Praxe (ověřeno na třech veřejných výpisech – prováděcí dokumentace a školní práce – a na článku k ČSN 01 3420)

- Okna a dveře mají **každé svou tabulku**. U větších staveb jde o **karty** (označení, obrázek, pod ním údaje),
  u menších o tabulku se schématem v řádku; obojí je běžné.
- Schéma oken je **pohled zvenku** a píše se to k němu. Dveře se popisují ze strany, na kterou se otevírají – jen
  odtud platí levé a pravé; počty levých a pravých se uvádějí zvlášť.
- Kótuje se **celková šířka pod obrázkem a výška vedle něj**, obvykle v měřítku 1 : 50. Otevírání je „V“ z rohů.
- Údaje oken: rozměr, počet, rám, členění a otevírání, zasklení, Uw, kování, parapet. Údaje dveří: rozměr, průchod,
  L / P, zárubeň, práh, požární odolnost, kování.
- Balkonové dveře a HS portály bývají ve výpisu oken (stejný výrobce), interiérové a vchodové dveře ve výpisu dveří.

## Jak je to udělané

- Obrázek je **vlastnost zdroje výkazu** (`schedule/picture.ts`, `ScheduleSourceDef.picture`): zdroj řekne strany,
  kóty a nakreslí prvek. Další druh (nábytek, zábradlí) se připojí jedním objektem. Dnes `windows`, `doors`,
  `roof-windows` (`window/schedule-picture.ts`).
- Kreslí se z týchž obrysů a značek jako fasáda, řez a náhled typu (`viewRings`, `viewMarks`), čáry dává funkce
  grafiky a styl prvního pohledu se střední podrobností.
- Papír: `sheet/schedule-picture.ts` (mm papíru), `schedule-table-drawing.ts`, `schedule-cards-drawing.ts`,
  rozložení na listy `schedule-paging.ts` (list si pamatuje jen volné místo a číslo části), výběr místa a formátu
  `schedule-fit.ts`. Okno výkazu, výkres i PDF berou tentýž obrázek.
- Lomení patří umístění na výkrese (`SheetSource.layout`), ne výkazu.

## Rozhodl Code (k potvrzení)

1. Balkonové dveře a HS portál (dveře s okenním křídlem) jsou ve Výpisu oken za okny; značku D a třídu IfcDoor si
   nechají. Nahrazuje bod 8 v `STAV-okna-dvere.md`.
2. Střešní okna zůstávají ve Výpisu oken; *Výpis střešních oken* obrázek umí, výchozí ho má vypnutý.
3. Obrázek je v nových výpisech zapnutý, 1 : 50, kóty otvoru. Výchozí podoba je tabulka.
4. Zrcadlené šikmé nebo nesymetrické okno má při zapnutém obrázku vlastní řádek – jeden obrázek by lhal.
5. Dva kusy téhož typu v různém parapetu jsou dva řádky (jako dosud).
6. *Umístit na výkresy* zvolí nejmenší formát z A3–A0, kde výpis zabere nejvýš dva listy. Další listy mají v názvu
   „pokračování“. Po změně měřítka, podoby nebo počtu řádků se výpis na listech přeskládá sám; co se nevejde, ohlásí
   poslední list a *Doplnit další listy* je založí. Zkrátí-li se výpis, přebytečný list to napíše.
7. Průchod dveří je šířka dveřního křídla; boční díl a nadsvětlík se nepočítají. Dřív se počítaly, takže se změnila
   i popiska dveří s bočním světlíkem v půdorysu (v ukázkách 1 290 → 800).
8. Sloupec Otevírání u jednoho pole píše jen způsob („otvíravě-sklopné“, bez „1 pole:“).
9. Obrázek má v okně výkazu bílý podklad i v tmavém vzhledu, jako výkres.

## Otevřené

- Počty levých a pravých v jednom řádku vedle sebe (dnes jsou to dva řádky).
- Karty na listu nevyužijí místo nad razítkem, když výpis stojí vedle něj.
