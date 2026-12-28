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
| předlohy podhledů, Moje atypy | knihovna prohlížeče, mají ji všechny projekty; šablona ji nenese |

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
