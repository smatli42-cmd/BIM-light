# Skupiny prvků – kompletní rozbor (Revit, Archicad, AutoCAD × BIM-light)

Úkol uživatele 2026-11-29: dohledat úplné chování skupin v Revitu a Archicadu, proklikat naši implementaci
(`?ukazka=skupiny`, nová skupina v `?ukazka=dum`) a sepsat, co chybí a co změnit – ke schválení najednou.
Stav implementace: `docs/STAV-skupiny.md`. Nic z návrhů níže zatím není naprogramováno.

## 1. Jak to dělají jiné programy (shrnutí ze zdrojů)

**Revit – modelová skupina (Model Group)**
- Klik vybere celou skupinu, Tab zvýrazní prvek uvnitř (jen k prohlížení / vyloučení). Skupina má **počátek**
  (modrý bod, jde posunout a otočit) a **referenční podlaží** + odsazení počátku.
- **Upravit skupinu** (Edit Group): ostatní ztlumené, panel Přidat / Odebrat / Připojit (detailní skupinu) /
  Dokončit / Zrušit. Co se v režimu úprav nakreslí, **přidá se do skupiny samo**. Změna platí pro všechny
  instance typu.
- **Vyloučit prvek** (Exclude): prvek zůstane v typu, ale v této jedné instanci se neukáže a nepočítá do výkazů;
  **Obnovit vyloučené** (Restore / Restore All). Smazání prvku Tabem uvnitř instance = vyloučení.
- Úprava prvku skupiny mimo režim úprav → okno **Opravit skupiny** (Fix Groups): Zrušit skupinu / Vytvořit
  nový typ skupiny / Povolit změnu.
- Typ skupiny: **Duplikovat** typ, **Zaměnit typ** instance výběrem typu (počátek nového na místě starého),
  přejmenovat; **Vybrat všechny instance** (v pohledu / v projektu); **Prohlížeč projektu → Skupiny**
  (Modelové / Detailní): přetažením vložit, přejmenovat, smazat typ, Uložit skupinu do souboru, Načíst jako
  skupinu, Převést na odkaz (link).
- **Detailní skupina** (kóty, popisky, čáry – patří pohledu) a **připojená detailní skupina** (Attached Detail
  Group – popisy navázané na modelovou skupinu, zobrazí se jen v pohledech určitého směru).
- Kopírování: Kopie, Zrcadlit, Pole („Seskupit a přidružit“ – pole jako skupina), Vložit zarovnaně na vybraná
  podlaží (skupina se zopakuje na jiných podlažích). Prvky skupiny jsou ve výkazech jednotlivě.
- Doporučení praxe: hostitel i hostované prvky (stěna + okno) vždy ve stejné skupině; nevnořovat víc než 2 úrovně;
  podlaží a osnovy do skupin nedávat; zrcadlení může obrátit některé prvky.

**Archicad – skupina (Group) a hotlink modul**
- Ctrl+G seskupí, Ctrl+Shift+G rozdělí (vnořenou skupinu jen o úroveň, při vypnutých skupinách až na prvky).
- **Pozastavit skupiny** (Suspend Groups, Alt+G): přepínač, kdy klik vybírá jednotlivé prvky – úpravy jednoho prvku
  bez rozbíjení skupin. Vnořené skupiny jsou běžné.
- Skupina v Archicadu **není propojená** – opakování řeší **hotlink modul** (umístit z modulu, upravit zdroj =
  změní se všechny, Zrušit hotlink = vložené prvky, Uložit výběr jako modul s nahrazením výběru, posun / otočení
  instance zůstane).
- Tab: přepíná prvky pod kurzorem (předvýběr), stejně jako u nás.

**AutoCAD – skupina (GROUP) a blok (BLOCK)**
- Skupina = pojmenovaný výběr (GROUP, UNGROUP, GROUPEDIT Přidat / Odebrat / Přejmenovat), výběr skupin se
  přepíná Ctrl+Shift+A (PICKSTYLE) – obdoba Archicad Pozastavit skupiny.
- Blok = definice + vložení (instance s umístěním, otočením, zrcadlením), úprava definice (BEDIT / REFEDIT) změní
  všechna vložení, Rozložit (EXPLODE) = obdoba Odpojit / Zrušit. Naše propojená skupina je obdoba bloku.

## 2. Co jsem proklikal (2026-11-29, Playwright na sestavené stránce)

`?ukazka=skupiny`: klik, předvýběr kurzorem, tažení skupiny, šipky, Ctrl+C / Ctrl+V, Del, Ctrl+Z, Tab + změna
a smazání jednoho prvku, dvojklik, R na skupině trámů, pravé tlačítko, rámeček, Odpojit, Upravit skupinu, okno
řezu, 3D. `?ukazka=dum`: skupina ze stěny s oknem, desky, kóty a místnosti; propojená kopie; změna okna, nové
okno, prodloužení stěny, posun desky, přejmenování, vnořená skupina, zrušení a Undo, kopie stěny napojené na jiné.

## 3. Tabulka funkcí

Stav u nás: ✅ funguje · ⚠️ chyba · ❌ chybí · ≈ funguje jinak než vzor.

| Funkce | Revit | Archicad | U nás | Návrh pro nás |
|---|---|---|---|---|
| Seskupit s názvem | Group, název | Ctrl+G (bez názvu) | ✅ Ctrl+G, okno s názvem | ponechat |
| Zrušit skupinu | Ungroup | Ctrl+Shift+G, o úroveň | ✅ o úroveň, Undo vrátí | ponechat |
| Přejmenovat | typ v prohlížeči | – | ⚠️ jde dát název, který už má jiný typ (dva typy „Nároží N1“) | odmítnout duplicitní název (hláška) |
| Klik vybere celou skupinu | ano | ano (když nejsou pozastavené) | ✅ půdorys, řez, 3D | ponechat |
| Předvýběr kurzorem | zvýrazní skupinu | ano | ✅ celá skupina | ponechat |
| Tab na prvek uvnitř | ano | ano | ✅ půdorys, řez; ❌ 3D | Tab i ve 3D |
| Shift / Ctrl+klik | Ctrl přidá, Shift ubere | Shift | ✅ obojí přidá / ubere | ponechat |
| Rámeček | celá skupina, když zasažena | ano | ✅ rozšíří na celou skupinu; ≈ v podkroví začne tažení na desce stropu (posune desku místo rámečku) | stisk na nevybraný plošný prvek pod jinými = rámeček (Alt nebo nastavení), řešit v pravidlech výběru |
| Pozastavit skupiny | – (Tab) | Alt+G | ❌ | přepínač „Skupiny vypnuté“ (Alt+G) ve spodní liště: klik vybírá jednotlivé prvky |
| Dvojklik | Upravit skupinu | otevře nastavení | ≈ vybere jeden prvek | dvojklik = **Upravit skupinu** (Revit) |
| Upravit skupinu (režim) | ztlumení, Přidat / Odebrat / Dokončit / Zrušit | – | ✅ plus jeden krok Undo | ponechat |
| Nové prvky v režimu úprav | přidají se samy | – | ❌ musí se Přidat ručně | nakreslené v režimu úprav přidat do skupiny samo |
| Režim úprav v řezu / 3D | ano | – | ❌ lišta jen v půdorysu | lišta a ztlumení i v řezu a 3D |
| Přesun tažením, M, šipky | ano | ano | ✅ změní jen umístění instance | ponechat |
| Kopie propojená / samostatná | kopie = instance; samostatná přes Duplikovat typ | – / hotlink | ✅ volba v panelu, poslední použitá | ponechat |
| Pole | Group and Associate | ano | ✅ P | ponechat |
| Otočit / zrcadlit | ano | ano | ⚠️ jen skupiny ze stěn; u trámů / desek hláška „Nejdřív vyber stěny“ (zavádějící) | rozšířit K1 o otáčení / zrcadlení všech druhů; do té doby správná hláška |
| Kopírovat / Vložit (Ctrl+C / V) | ano | ano | ⚠️ „Schránka je prázdná“ – schránka umí jen stěny | schránka přes službu K1 pro všechny druhy, skupina se vloží jako instance |
| Smazat (Del, info box) | ano | ano | ✅ | ponechat |
| Smazat z nabídky na stěně | ano | ano | ⚠️ maže jen vybrané stěny (trámy, desky skupiny zůstanou) | stejné jako Del (`selection.delete` s celým výběrem) |
| Úprava jednoho prvku (Tab) mimo režim úprav | okno Opravit skupiny | Suspend | ≈ změna se tiše přenese do všech instancí | ponechat přenos, ale ve stavovém řádku / hlášce „změněno v N instancích“, Undo jedním krokem ✅ |
| Smazat jeden prvek (Tab + Del) | = vyloučit z instance | – | ≈ smaže ho ze všech instancí | Tab + Del = **vyloučit z této instance** (Revit); smazat ze všech jen v Upravit skupinu |
| Vyloučit / Obnovit prvek | ano | – | ❌ | příkazy `group.exclude` / `group.restore`, ve výkazech se vyloučené nepočítají |
| **Změna otvoru** (šířka, typ) ve stěně skupiny | změní všechny instance | hotlink ano | ⚠️ **nepřenese se** (kopie zůstane 1200 při originálu 1400) | přenos obsahu musí poznat změnu otvorů hostitelů |
| **Nový otvor** ve stěně skupiny | v režimu úprav, všude | – | ⚠️ **nepřenese se** do propojených kopií | dtto; nový otvor ve stěně skupiny patří skupině |
| Prodloužení stěny, posun desky | všude | – | ✅ přenese se | ponechat |
| Kóta na prvek mimo skupinu | detailní skupina; vazba mimo = varování | – | ⚠️ kopie kótu tiše zahodí (originál 4 členy, kopie 3) | kóta jen na prvky skupiny jde do kopie; kóta ven se nekopíruje **s hláškou**, nebo nepustit do skupiny |
| Detailní / připojená detailní skupina | ano | – | ≈ kóty jsou přímo členy | zatím stačí; kóty skupiny patří podlaží (základ 28) |
| Počátek skupiny | modrý bod, posun, otočení | bod umístění modulu | ❌ nevidí se (počítá se ze středu) | zobrazit počátek u vybrané skupiny, tažením / příkazem `group.setOrigin` posunout bez posunu prvků |
| Podlaží a výška instance | referenční podlaží + odsazení | podlaží modulu | ≈ skupina patří podlaží, výška se nemění | v info boxu Podlaží a Odsazení počátku; **kopie na jiná podlaží** (`group.copyToStoreys`) |
| Vybrat všechny instance | v pohledu / v projektu | – | ❌ | tlačítko v info boxu a příkaz |
| Zaměnit typ instance | výběr typu | – | ❌ | výběr typu skupiny v info boxu (počátek na místě) |
| Duplikovat typ / Odpojit | Duplicate | Break hotlink | ✅ Odpojit = nový typ „V1-2“ | ponechat; Odpojit i bez dalších instancí jako „Duplikovat typ“ |
| Seznam skupin (prohlížeč) | Project Browser → Groups | Hotlink Manager | ❌ | v Obsahu záložka Skupiny: typy, počet instancí, vybrat, přejmenovat, smazat nepoužitý typ, vložit tažením |
| Uložit / načíst skupinu jako soubor | Save Group / Load as Group | modul .mod | ❌ | později s knihovnou (základ 21: typ v projektu = kopie z knihovny) |
| Vnořené skupiny | ano (≤ 2 úrovně) | ano | ✅ data i Ctrl+G nad skupinou | ponechat |
| Výkazy | prvky jednotlivě; výkaz skupin (počet) | ano | ✅ prvky jednotlivě; ❌ sloupec Skupina, výkaz skupin | sloupec „Skupina“ v obecných výkazech + výkaz typů skupin (název, počet instancí, prvků) |
| IFC | IfcGroup | IfcGroup | ✅ IfcGroup + IfcRelAssignsToGroup | ponechat |
| AI (příkazy / dotazy) | – | – | ✅ group.* + group.list / group.of | doplnit k novým funkcím |

## 4. Seznam ke schválení (najednou)

**Schváleno uživatelem 2026-11-29 („Ano, celý“): body 1–19.** Body 20 a 21 ne (zapsány do Otevřených v
`STAV-skupiny.md`). Hotové body jsou označené ✅.

### Chyby (opravit) – podle priority
1. ✅ **Změna otvoru ve stěně skupiny se nepřenese do propojených instancí** (šířka, výška, typ, posun otvoru).
2. ✅ **Nový otvor ve stěně skupiny** se nepřenese do propojených instancí (a nepatří skupině).
3. ✅ **Kopie skupiny tiše zahodí kótu**, která odkazuje i na prvek mimo skupinu (kopie má méně členů než originál).
4. ✅ **Ctrl+C / Ctrl+V** skupiny (i trámů, desek) nefunguje – „Schránka je prázdná“ (schránka zná jen stěny).
5. ✅ **Smazat z nabídky pravého tlačítka na stěně** smaže jen stěny výběru – ostatní členy skupiny zůstanou.
6. ✅ **Přejmenování** dovolí název jiného typu skupiny (dva různé typy se stejným jménem).
7. ✅ **Otočit / zrcadlit skupinu trámů** hlásí „Nejdřív vyber stěny“ – zavádějící; skutečné omezení je K1 (viz 13).

### Chybí / změny chování – podle priority
8. ✅ **Tab + Del = vyloučit prvek z této instance** (Revit Exclude), **Obnovit vyloučené** v info boxu; vyloučené se
   nekreslí a nepočítají. Smazání ze všech instancí jen v režimu Upravit skupinu.
9. ✅ **Dvojklik na skupinu = Upravit skupinu** (Revit); jeden prvek dál Tabem.
10. ✅ **Režim Upravit skupinu:** nově nakreslené prvky se přidají samy; lišta a ztlumení i v okně řezu a ve 3D.
11. ✅ **Úprava jednoho prvku mimo režim úprav**: hláška „Změněno ve všech N instancích skupiny V1“ (přenos zůstává,
    jedno Undo).
12. ✅ **Počátek skupiny**: zobrazit u vybrané skupiny, posun / otočení počátku bez posunu prvků; info box Podlaží
    a Odsazení.
13. ✅ **Otočit / zrcadlit všechny druhy** (desky, střechy, trámy, místnosti, kóty) – rozšíření služby K1, pak i skupiny.
14. ✅ **Vybrat všechny instance** (info box, příkaz) a **Zaměnit typ instance** (výběr typu skupiny v info boxu).
15. ✅ **Obsah → Skupiny**: typy skupin, počet instancí, vybrat, přejmenovat, smazat nepoužitý typ, vložit instanci.
16. ✅ **Kopie na jiná podlaží** (Revit Vložit zarovnaně na podlaží) – `group.copyToStoreys`.
17. ✅ **Výkazy**: sloupec „Skupina“ u prvků a výkaz typů skupin (název, instance, prvky).
18. ✅ **Pozastavit skupiny (Alt+G)** – přepínač ve spodní liště (Archicad): klik vybírá jednotlivé prvky.
19. ✅ **Tab ve 3D okně**.
20. **Rámeček v podkroví**: tažení začaté na nevybrané desce pod jinými prvky začne rámeček místo posunu desky
    (týká se výběru obecně, ne jen skupin – navrhuji probrat zvlášť).
21. Později (s knihovnou, základ 21): **uložit skupinu do knihovny / načíst jako skupinu**.

Rozhodl Code (do schválení): vzorem je Revit (propojená skupina = typ + instance), z Archicadu jen Pozastavit
skupiny; detailní skupiny (kóty patřící pohledu) se nezavádějí – kóty patří podlaží (základ 28) a jsou přímo
členy skupiny.

## Zdroje

- Revit – vyloučení prvku ze skupiny, obnovení: https://help.autodesk.com/cloudhelp/2023/ENU/Revit-Model/files/GUID-C971CE95-3F98-4E77-8F26-4AF2D26B36B4.htm
- Revit – přidání / odebrání prvků (Edit Group): https://help.autodesk.com/cloudhelp/2016/ENU/Revit-Model/files/GUID-69AACF6E-4130-4499-8160-25DE412D2C97.htm
- Revit – úpravy skupin (přehled): https://help.autodesk.com/cloudhelp/2016/ENU/Revit-Model/files/GUID-B59163B4-E1DF-4C10-9DB9-F64B2861825E.htm
- Revit – připojená detailní skupina: https://help.autodesk.com/cloudhelp/2023/ENU/Revit-Model/files/GUID-693AE6F9-C37C-458F-9259-06F183EC068F.htm
- Revit – záměna typu skupiny (počátek na místě první): https://help.autodesk.com/cloudhelp/2016/ENU/Revit-Model/files/GUID-DA159F50-6AA3-4C7E-8350-7F25541268CC.htm
- Revit – počátek skupiny a skupiny v prohlížeči: https://ukcommunity.arkance.world/hc/en-us/articles/21566369325330-Revit-2023-Groups-Setting-the-Origin-Groups-in-the-Project-Browser
- Revit – vyloučení místo nové skupiny (praxe): https://emea.support.arkance.world/hc/hu/articles/36465306050194-Revit-2020-Exclude-Elements-from-a-Group-Instance
- Revit – zásady (hostitel + hostované, vnoření, podlaží): https://ukcommunity.arkance.world/hc/en-us/articles/21566382063250-Revit-2023-Avoid-Problems-with-Groups, https://bimpure.com/blog/16-tips-to-master-model-groups-in-revit
- Archicad – skupiny prvků: https://help.graphisoft.com/AC/26/INT/_AC26_Help/030_Interaction/030_Interaction-100.htm
- Archicad – Pozastavit skupiny, vnořené skupiny (komunita): https://community.graphisoft.com/t5/Modeling/How-do-I-keep-groups-within-a-group/td-p/142831
- Archicad – úprava obsahu hotlink modulu: https://help.graphisoft.com/AC/28/INT/_AC28_Help/080_Collaboration/080_Collaboration-59.htm
- AutoCAD – příkazy pro skupiny: https://help.autodesk.com/cloudhelp/2024/ENU/AutoCAD-LT/files/GUID-C37EF934-127D-417A-AA81-296D3CC02E97.htm
