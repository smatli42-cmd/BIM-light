# STAV – šablony projektu a převzetí nastavení

Starší etapy SP3 a SP4: `STAV-zobrazeni.md`; návrh `navrh-sablony-pohledy.md`; nápověda
`zaciname/sablony-projektu.md` a `prevzit-nastaveni.md`.

## Šablona nese všechno kromě modelu (pokyn uživatele 2026-12-28)

- **Nově se přebírá a ukládá do šablony:** značky 2D s kresbou, jejich kategorie, vlastní razítka s kresbou, profily
  parametrické i kreslené, styly čel, nahraná loga, složky pohledů a výkresů, rozpětí polic, grafika výkresových
  listů a vlastní pole informací o projektu (bez hodnot). Formát dat se nemění (187).
- **Údaje klienta:** `withoutClientInfo` nechá hodnoty jen zpracovateli, projektantům a vlastníkovi dokumentu; volá
  ji uložení šablony, Uložit do šablony i nový projekt, takže platí i pro starší šablony. Samo otevření souboru
  šablony nic nezahazuje (`tools/vydani-prevody.test.mjs`).
- **Prázdné výkresové listy:** `TemplateParts.sheets`, výchozí vypnuto.
- **Úplnost hlídá** `standards/full-project.test.ts` (vlastní položka v každé části → šablona, převzetí, uložení do
  šablony) a `standards/parts.test.ts` (každá část modelu je v `STANDARDS_PARTS`, nebo má v `NOT_STANDARDS` či
  `NOT_GLOBALS` důvod). Nová část bez zařazení nebo bez receptu v `full-project.ts` = červený test.

### Co se nepřebírá a proč

| Část | Důvod |
| --- | --- |
| prvky, terén, georeference, název projektu | tahle stavba |
| budova a podlaží | založí je nový projekt ze šablony; převzetí páruje pohledy podle názvu podlaží |
| varianty | patří prvkům |
| typy skupin | nesou prvky projektu, přenáší je schránka |
| sestavy nábytku | vztah mezi skříněmi projektu; do dalších projektů přes Moje atypy |
| rozvinuté pohledy místností, výkresy kusů | patří místnosti a kusu |
| výkresy | kreslí pohledy projektu; šablona umí jen prázdné listy |
| odstup a skrytí automatických pohledů | poloha této stavby |

### Rozhodl Code

- **SB1** Kreslený profil v sobě nese svou kresbu, samostatně se nenabízí. Pracovní kresby (obrys desky, trasa,
  značka předmětu) se nepřenášejí, založí se znovu při úpravě.
- **SB2** Loga mají výchozí režim *ponechat obě* (různá loga se jmenují „logo.svg“), ostatní knihovna *jen nové*. Společný
  režim „všude přepsat / jen nové“ se log netýká: typ skříně by dostal cizí logo.
- **SB3** Pořadí složek, kategorií a stylů patří cíli, nové položky jdou na konec.
- **SB4** Vlastní pole se párují podle názvu; odkaz v textu razítka se přepíše na klíč v cíli. Pole, které
  razítko potřebuje, přijde s ním i bez výběru.
- **SB5** Projekt v šabloně se jmenuje „Šablona“ – název zakázky je údaj klienta.
- **SB6** Prázdný list nese název (i automatický podle první kresby), číslo, formát, rámeček, razítko a složku; ne datum
  vydání, revizi, kreslil a kontroloval ani čáry a texty nakreslené přímo na listu.
- **SB7** Zdroj, který údaje kanceláře nemá, se hlásí jako shoda (dřív „přepíše se“ bez změny).

## Moje atypy a předlohy podhledů nese projekt (pokyn uživatele 2026-12-28, formát 189)

- Nové části modelu `atypLibrary`, `atypCategories` a `ceilingPresets`; starší soubor je dostane prázdné. Přenáší je
  šablona, nový projekt, Převzít nastavení i Uložit do šablony, stejně jako ostatní nastavení.
- Aplikace ukazuje prohlížeč a projekt dohromady (`atyp-library/union.ts`, `ceiling/own-presets.ts`), stejné jednou,
  a ukládá na obě místa (`session/atyp-library.ts`, `session/ceiling-presets.ts`).

### Rozhodl Code

- **SB8** Stejnost se pozná podle obsahu, ne podle verze, data a kategorie. Stejný název nebo id s jiným obsahem =
  dvě položky; na odkaz kopie ve výkresu slyší vyšší verze. Při stejném obsahu dá název a kategorii vyšší verze.
  Uloží-li se nová verze, zatímco druhé místo má pod týmž id jiný obsah, zůstane tamní podoba vedle jako „… (2)“
  (`keepOld`). Číslovaná kopie se stejným obsahem se bere jako tatáž položka, opakované přidání nic nezdvojí.
- **SB9** Položky prohlížeče se do projektu nepřidávají samy: tlačítko **Přidat do projektu** v Knihovně a v panelu
  podhledu, nebo zaškrtávátko v okně Uložit jako šablonu (výchozí zapnuté, jen když je co přidat).
- **SB10** Převzetí má u předloh a atypů výchozí režim *ponechat obě*; společné „všude přepsat“ se jich netýká.
- **SB11** Položka je v projektu uzavřený balíček (text): výkazy, kontrola ani přečíslování do ní nezasahují. Název
  projektu, údaje klienta a georeference se z balíčku vynechávají.
- **SB12** Bez přepínače: klikání v Knihovně zůstalo, přibyl popisek místa a tlačítko.
- **SB13** Zrušen strop 12 předloh podhledů; nejstarší se při něm potichu ztratila.

## Revize přenosu 2026-12-30

- **SB14** Položka, která jde do projektu jen jako závislost (kombinace vrstev stylu), nepřepíše to, co si projekt od
  posledního převzetí změnil sám. Výslovně vybraná se přepíše jako dřív.
- **SB15** `project.templateStatus` vrací k výběru `update` i `modes`: bez nich zůstala změna materiálu a typu v šabloně
  nepřevzatá (výchozí *jen nové*). Okno se s dotazem srovnalo, viz SB16.

## Návrhy 30. 12. (B5, schváleno uživatelem 2026-12-30; hotovo 31. 12. 2026)

- **SB16** Okno *Převzít nastavení* u šablony projektu předvolí *přepsat* v části, kde se položka změnila jen v šabloně.
  Výběr i režim počítá `templateUpdate` (jádro), stejně jako `project.templateStatus`. Co změnil projekt nebo obě strany,
  vybrané není a zůstane; zaškrtneš-li to v téže části ručně, platí pro část zase výchozí režim (*jen nové*).
- **SB17** Rychlé volby *Vše, co se liší*, *Jen nové* a *Nic* předvolený režim zruší (platí výchozí režim části, jako
  dosud). Ručně zvolený režim části má přednost vždy.
- **SB18** Závislost vybrané položky nepřepíše ani vlastní položku projektu stejného názvu, která ze šablony nepochází.
