# Skupiny prvků (K2) – stav

Zadání: úkol K2 koordinátora 2026-11-29, pravidla v `docs/pravidla-interakce-bim-light.md` › Skupiny prvků
[R, 2026-11-29]. Scéna `?ukazka=skupiny`, ve `?ukazka=dum` jsou nárožní krokve skupina „Nároží N1“.

## Hotovo – fáze A (2026-11-29)

- **Data (migrace 48 → 49):** `model.groupTypes` (typ skupiny: název) a `model.groups` (instance: typ,
  podlaží, umístění `{x, y, z, rotationDeg, mirrored}`, `memberIds`). Člen = id libovolného druhu (stěna,
  deska, střecha, trám, otvor, otvor v desce, místnost, kóta, výšková kóta, jiná skupina = vnořená).
  Prvek najde svou skupinu indexem `groupOf` / `topGroupOf` (`core/src/group/members.ts`).
- **Příkazy** (`commands/group/`): `group.create` (Seskupit, Ctrl+G, s názvem; prvek z jiné skupiny se vezme
  celou skupinou → vnořená), `group.ungroup` (Ctrl+Shift+G), `group.rename`, `group.detach` (Odpojit → nový
  typ „V1-2“), `group.setMembers` (Upravit skupinu: přidat / odebrat), `group.copy` (vektor, počet, rozteč /
  rozdělit, Propojená / Samostatná), `group.delete`. Dotazy `group.list`, `group.of`.
- **Propojené instance** (`group/follow.ts`, navázaný přepočet v editoru jako u desek): po každém příkazu se
  smazaní členové vyřadí, prázdné skupiny a nepoužité typy zmizí; posun všech prvků instance o stejný vektor
  = změna umístění (ostatní instance stojí); jiná změna obsahu propojené instance se přenese do ostatních
  instancí téhož typu (jejich prvky se nahradí kopií upravené instance posunutou o rozdíl umístění).
- **Undo režimu úprav:** `Editor.squash(from, label)` sloučí kroky režimu do jednoho „Upravit skupinu“,
  `Editor.rollback(from)` je zahodí (Zrušit).
- **IFC:** každá instance = IfcGroup (Name = název typu, ObjectType = id typu), členové přes
  IfcRelAssignsToGroup, vnořená skupina je členem nadřazené.
- **Výkazy:** skupiny nic nemění – prvky se počítají jednotlivě (test).
- **Rozhraní:** Ctrl+klik = Shift+klik; klik na prvek ve skupině vybere celou skupinu, Shift / Ctrl+klik
  přidá / ubere celou; Tab nebo dvojklik vybere jen prvek pod kurzorem. Ctrl+G → okno s názvem,
  Ctrl+Shift+G zruší. Pravé tlačítko: Seskupit, Zrušit skupinu, Upravit skupinu. Info box Skupina: název
  (přejmenovat), počet prvků, propojená / samostatná, Upravit skupinu, Odpojit, Kopírovat (Propojená /
  Samostatná, posun X / Y, počet), Zrušit skupinu, Smazat. Režim Upravit skupinu: lišta nahoře (Přidat /
  Odebrat vybrané, Hotovo, Zrušit), ostatní prvky ztlumené.
- Testy: `group/group.test.ts`, `ai/scenario-groups.test.ts`, `samples/groups-sample.test.ts`,
  `ifc/group.test.ts`, e2e `skupiny.spec.ts`.

## Rozhodl Code (k potvrzení)

1. Členství drží skupina (jako IfcRelAssignsToGroup), prvek ho nemá jako vlastní pole – „prvek ví, ve které
   skupině je“ přes index `groupOf`. Jeden zdroj pravdy, nic se nerozjede při Undo.
2. Název patří typu skupiny (Revit Group Type): přejmenování změní všechny propojené instance.
3. Přenos změny do propojených instancí nahradí jejich prvky kopiemi (nová id). Kóty a napojení na prvky
   mimo skupinu v ostatních instancích se tím ztratí (Revit hlásí totéž jako varování). Změna stavu nebo typu
   prvku v jedné propojené instanci se přenese také (Revit: parametry členů jsou společné).
4. Posun celé instance se pozná podle toho, že se všechny prvky posunuly o stejný vektor – pak se mění jen
   umístění. U skupiny s jediným prvkem je proto posun prvku vždy posun instance.
5. Úprava prvku vybraného Tabem (mimo režim Upravit skupinu) je úprava obsahu a přenese se (jako Revit po
   potvrzení „povolit“). Režim Upravit skupinu navíc ztlumí okolí a sloučí kroky do jednoho Undo.
6. Kopírují se prvky (stěny i s otvory, desky, střechy, trámy) a vnořené skupiny; kóty, místnosti a
   samostatné otvory zůstávají jen v originálu (doplní služba K1).
7. Počátek skupiny = střed obálky prvků (pro otáčení ve fázi B).
8. Seskupit skupinu, která už je celá jedna skupina, je odmítnuto; prvek jiné skupiny do skupiny přidat nejde.

## Otevřené – fáze B (čeká na K1)

- Přesun (M), kopie (K), vícenásobná kopie, pole (P), otočení (R), zrcadlení (F) celé skupiny přes službu
  K1 (vektor 3D) a volba Propojená / Samostatná v jejich info boxu. Teď: kopie / pole jen posunem z info boxu
  Skupina (`group.copy`); tažení vybrané skupiny posouvá jen stěny jako dosud.
- Zapojení: `GroupContentCopier` v `core/src/group/copy.ts` je místo pro službu K1 (dnes výchozí
  `copyByVector` přes `selection.copyArray`); otočení / zrcadlení umístění v `group/follow.ts` (`propagate`,
  `withPlacementShift`) – dnes jen posun.
- Kopie kót, místností a samostatných otvorů ve skupině.
- 3D okno: klik vybere jen prvek (výběr skupiny v 3D nedoplněn).
