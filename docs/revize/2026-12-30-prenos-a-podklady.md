# Revize: přenos mezi projekty, šablony a podklady (30. 12. 2026)

**Výsledek: vydání nic nebrání.** Přenos domu do jiného projektu měl chyby, které šly poznat až na výkresu nebo ve
výkazu. Jsou opravené a hlídané testy. Stejné chyby jsou i v dříve vydaných verzích pracovního programu.

## K rozhodnutí (jedna otázka)

**Má *Převzít nastavení* ze změněné šablony přepsat i materiály a typy, které sis v projektu neměnil?**
Dnes je okno předvybere, ale nechá je, jak jsou („zůstane“), protože přepsaný typ změní prvky v modelu. Kdo změní v šabloně
skladbu stěny, musí u části přepnout na *přepsat*.
**Doporučuji ano, jen u šablony, ze které projekt vznikl:** okno dál ukáže „změní 14 prvků“ a to, co sis upravil sám,
zůstane. Do rozhodnutí se nic nemění.

## Co se opravilo

| Co se dělo | Dnes |
| --- | --- |
| celý dům vložený do jiného projektu se naskládal do jednoho podlaží | podlaží zůstanou nad sebou; chybí-li v cíli, program řekne které |
| otvor v podlaze místnosti zůstal po vložení 10 km daleko | je na svém místě, i při posunu a otočení |
| dům vkládaný po podlažích měl otvor schodiště dvakrát | jednou |
| výšková kóta na podestě ukázala po kopii ±0,000 místo +1,500 | drží zkopírovanou podestu |
| řada kót se po kopii rozpadla, vynášecí čáry vedly přes místnost | zůstane řadou |
| zeď pod širokým vikýřem se vložila bez výřezu (9,0 místo 3,2 m³) | výřez jde s vikýřem |
| okna a dveře dostaly jiná čísla, i když v cíli byla volná; kopie střešních oken měly čísla shodná | O05 zůstane O05; stejná čísla nevzniknou |
| převzetí stylu ze šablony přepsalo kombinaci vrstev, kterou si projekt upravil sám | vlastní úprava zůstane |
| AI převzala změny šablony bez materiálů a typů, aniž by to poznala | dostane k výběru i správný režim |
| prázdné, cizí a zamčené PDF se odmítlo anglicky | řekne česky, co s ním |
| výkaz nešlo myší omezit na podlaží, legenda elektro na výkresu 1.NP počítala celý dům | v nastavení výkazu je *Podlaží* |
| nový výkaz se na výkrese nadepsal „Nový výkaz“ | „Výkaz stěn“, „Legenda elektro“… |

---

# Příloha

## Jak se zkoušelo

- **Kopie:** 315 ukázkových projektů zkopírováno po podlažích i jako celý dům do jiného projektu. Porovnán půdorys,
  objem a barvy těles, výkazy a počty prvků s předlohou. Zpět vrátí cíl beze zbytku, celistvost bez chyb. Zvlášť cíl
  se stejně pojmenovanými, ale jinými typy (tvary beze změny) a cíl s jinými výškami podlaží. Vzory `.bimmod`
  z vydání 1 a 2 se vloží.
- **Šablony:** 180 náhodných projektů, u každého tři nové verze šablony po sobě a vlastní změny mezi nimi (472 převzetí).
  Nic nezmizelo, nezdvojilo se ani se nepřepsala vlastní změna. Šablony z vydání 1 a 2 založí projekt, který se od nich
  v ničem neliší, a převezmou i další verzi.
- **DXF:** táž kresba v mm, cm, dm, m, palcích a stopách, daleko v S-JTSK i bez údaje o jednotkách: odchylka 0.
  Čeština v UTF-8 i 1250. Soubor 15,8 MB (400 000 čar) skončí za 1,5 s hláškou o limitu 5 000 čar na značku.
- **Zaměření:** 60 náhodných terénů (3 až 150 bodů, zdvojené body, libovolné natočení): výška v bodě sedí na 4 mm. Bod, který
  výrazně nesedí s okolím, čeká na potvrzení (schválené chování).
- **PDF (čte ho AI):** stránky otočené o 90, 180 a 270°, s posunutým počátkem, ořezem a jinou jednotkou, víc stran: míry sedí.
- **Poškozené soubory:** 900 náhodně poškozených DXF, TXT, SVG a PNG. Žádný pád; odmítnutý soubor projekt nezměnil.

## Co se chová jinak a je to záměr

- Krov a vikýř se zkopírují jako samostatné díly (RD-42), ne jako živý krov. Objem střechy s krovem se proto liší o 0,2 %,
  bočních stěn vikýře o 4 až 9 %. **Návrh na později:** přenášet krov i vikýř celý.
- Řezy a jejich kóty se nekopírují. Místnosti a nábytek se číslují podle cílového projektu.
- Stěna vázaná na podlaží se přizpůsobí výšce podlaží v cíli. Nevejde-li se do ní okno, vložení se odmítne a řekne proč.
- Co se ze šablony smaže, v projektu zůstane.
- Text z DXF se vloží vodorovně, natočení se nepřevezme.

## Rozhodl Code

Kopie přes víc podlaží a čísla oken: `docs/STAV-kopie-mezi-projekty.md`. Převzetí ze šablony: `docs/STAV-sablony.md`, SB14 a SB15.
U výkazů, které otvory neodečítají (roviny střech, místnosti, legendy), zmizelo pole *Neodečítat otvory do*: nic nedělalo.

## Neprověřeno

Ruční práce v prohlížeči (Ctrl+C a Ctrl+V mezi dvěma kartami, výběr souboru v okně) se nezkoušela, jen výpočet za ní.
Mapy a ortofoto z ČÚZK se nestahovaly.
