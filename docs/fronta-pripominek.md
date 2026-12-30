# Fronta připomínek uživatele (čekají na další balík)

Připomínky k jiným částem programu, než na které se právě pracuje (WIP 1, `docs/pracovni-postup.md`).
Pořadí určuje koordinátor s uživatelem; hotovou položku smaž (commit „fronta připomínek: …“).

## PR3012-1 – Venkovní žaluzie u oken (2026-12-30) – nová funkce, nejdřív průzkum praxe a návrh

- Uživatel doslova: „musí se vytvořit venkovní žaluzie u oken viz obrázek z projektu“. Potřebuje je ve skutečném projektu
  (řez obvodovou stěnou s obkladem). Obrázek je z klientského výkresu, proto tu je jen popis.
- Co detail ukazuje: žaluzie je skrytá v kastlíku nad oknem **před překladem**, za obkladem fasády. V řezu je vidět stažený
  svazek lamel, za ním pás izolace u překladu. Obklad kastlík zakrývá a končí nad světlým otvorem. Okno je odsazené dovnitř,
  před ním svisle vede vodicí lišta.
- Směr řešení (k průzkumu a odsouhlasení): stínění jako volba okna (typ i jednotlivé okno), ne samostatný prvek kreslený ručně.
  Kastlík ve stěně vyřízne izolaci a obklad nad oknem, výška kastlíku podle výšky okna a druhu lamel, poloha stažená / vytažená.
  Projeví se v řezu, na fasádě, ve 3D, v půdorysu, ve výkazu oken a v IFC (`IfcShadingDevice`). AI totéž jedním příkazem.
- Zjistit před návrhem: běžné výšky svazku podle výšky okna, hloubky kastlíků, značku v půdorysu, varianty (podomítkový kastlík,
  přiznaný kastlík, roleta, screen) a co se uvádí ve výpisu.
- Dopad: nejspíš změna formátu dat. Souvisí: `docs/STAV-okna-dvere.md`, `docs/katalog-okna-dvere.md` (stínění odložené).

## PR1209-1 – Přesah střechy v řezu vypadá jako chyba (2026-12-09) – návrh schválen, balík P4 po DS2

- Uživatel doslova: „na obrázku je vidět, že to není pokračování střechy, ale nějaká chyba“ (řez střechou
  u okapu, typ s krokvemi a tepelnou izolací, strop podkroví napojený na střechu).
- Co je vidět: za lícem zdi (hranice přesahu) pokračují horní vrstvy (krytina, latě, kontralatě, pojistná
  hydroizolace); vrstva *krokve s TI* končí svisle u zdi (auto: nosná vrstva a vše pod ní končí). Podbití
  „rovnoběžně s krokvemi“ leží tam, kde by byl spodek krokví – pod ním a nad ním je prázdno, takže přesah
  vypadá rozpadlý: dvě rovnoběžné desky a mezi nimi díra.
- Pravděpodobná příčina: vrstva skladby *krokve s TI* spojuje krokve a izolaci. V praxi krokve do přesahu
  pokračují (krokve přesahují přes pozednici), končí jen izolace, parozábrana a SDK. Pravidlo auto
  („nosná vrstva končí“) to neumí vyjádřit.
- Směr řešení (k průzkumu praxe a odsouhlasení): vrstva může v přesahu pokračovat **jiným materiálem**
  (krokve bez izolace → v řezu krokev v pohledu nebo vzduchová mezera), auto u nosné vrstvy = pokračuje;
  podbití přiléhá ke spodku krokví. Ověřit i štít a vikýř.
- Souvisí: `docs/navrh-presah-strechy.md`, `docs/STAV-strechy.md` (P1 + P2), `roof-overhang/`.

## PR1209-2 – Střecha: vrstva dřeva navíc, která ve skladbě není (2026-12-09, doplněno 2026-12-10) – hotovo, v `main`

- Uživatel 2026-12-09 po P4: „střecha je pořád špatně“. 2026-12-10 upřesnil (snímek řezu a 3D): „střecha
  z jedné vrstvy, ale je tam jedna vrstva navíc, nějaké dřevo; je tam vždy a ve skladbě není“.
- Příčina v `main`: výchozí **podbití** přesahu 20 mm (P2, Rozhodl Code) – typ z knihovny ho dostal a kopie
  typu ho zdědila. Opraveno drobností `auto/strecha-bez-podbiti` (nový typ bez podbití, zapíná se u typu).
  Projekt, který podbití už má, si ho nechá: Editor typů › Střechy › typ › Podbití okapu / štítu vypnout.
- P4 (`f8171702`) přidával pás dřeva i u nosné vrstvy z jiného materiálu a u jednovrstvé skladby. Přeneseno nad
  `main` a opraveno: pás jen z nosné vrstvy krokví (dřevo / krokve s izolací) s další vrstvou nad ní,
  jednovrstvá střecha jde do přesahu celá. Náhled `nahledy/p4-krokve` (…/BIM-light/nahled/p4-krokve/
  ?ukazka=presah-strechy) – čeká na schválení. Uživatel 2026-12-10 upřesnil „dřevo pod celou střechou“ =
  podbití štítu (pás po celé délce štítu, v řezu pohledová čára) uložené v jeho projektu; migrace 84 → 85
  (`ea181eb5`, na webu) odebere výchozí podbití z uložených projektů, změněné zůstane. P4 uživatel schválil
  2026-12-10; sloučí se do `main` spolu s PR1209-3.

## PR1209-3 – Střecha a stěna: SDK se nespojí s omítkou, izolace se nepotkají (2026-12-10) – hotovo, v `main`

- Uživatel doslova: „přesah funguje, ale zjistil jsem další věc. V řezu se mi nespojí sádrokarton s omítkou na
  stěně a pokračuje dál. Měl by se napojit na omítku a měly by se potom spojit i izolace.“ (R1 na S3.)
- Upřesnění uživatele: „pokud jde o napojení, tak je to určené v nastavení, ale minimálně by měl sádrokarton
  skončit u stěny a dále nepokračovat.“
- Příčina: vrstvy *končí u stěny* (nastavení vrstvy skladby *V přesahu*) končily až v hranici přesahu na
  vnějším líci zdi, takže SDK a parozábrana běžely přes celou zeď.
- Oprava (`roof-overhang/walls.ts`, Rozhodl Code ve `STAV-strechy.md`): nad stěnou připojenou ke střeše končí
  na jejím vnitřním líci; řez, pohled, 3D, IFC. Vršek stěny podle nastavení stěny beze změny.
- Uživatel 2026-12-10 po náhledu: „místo sádrokartonu je tam mezera… nosná část stěny ani izolace nenavazují“
  a „podbití nevím, jak zrušit… bych udělal volitelné a nastavitelné“. Opraveno v náhledu: vršek stěny dojde
  sám ke spodní ploše první vrstvy nad zdí (krokve), odsazení je přídavek. Editor typu má sekci „Přesah
  a podbití“ hned pod skladbou: krokve v přesahu (jen krokve / končí u stěny / pokračuje), podbití okapu
  a štítu zvlášť (zapnout, materiál, tloušťka, okap rovnoběžně / vodorovně). Uživatel schválil 2026-12-10
  („strechy jsou ok“); sloučeno do `main` s P4, SCHEMA_VERSION 85 → 86.
- 3D oříznutí bez výplně řezu u vrstev střechy a vršku stěny pod střechou: drobnost v `main` (`c29e7347`).

## PR1217 – Připomínky ke grafice (2026-12-17), snímky mimo repo `D:\Claude\podklady\pripominky-2026-12-17\`

Rozdělení koordinátora: body 1, 2 (vzhled tlačítek), 6, 7 → R1 (náhled `nahledy/revize-r1`); bod 2 (návrh
panelu skříně) → grafický návrh modelem Fable, pak R7; body 3 a 5 → drobnosti; bod 4 → R2.

- **Bod 4 – záložky otevřených pohledů (R2).** Uživatel doslova: „nepochopitelně má každý název v rámečku
  k sobě ještě jeden rámeček s křížkem na zavření; ikonky jsou hrozně daleko od názvu a stačí otevřít jen pár
  výkresů a už se nedá přečíst, co je co“. Chce: každá záložka jeden rámeček (ikona těsně u názvu, × uvnitř),
  čitelné názvy i při mnoha záložkách, výrazně označený otevřený pohled (dnes jen „nevýrazný modrý proužek“).
  Vzor Ardit (5.webp) – princip, ne kopie.
- **Bod 4 – záhlaví pohledu (R2).** Zrušit přepínač výškových kót („kóty si vložím, jaké chci já“), zrušit
  přepínání stylů v záhlaví (je o kousek výš v horní liště) a rozbalovač „Okótovat…“ (terén, parapety
  a nadpraží) – uživatel neví, co to je. Příkazy v registru zůstávají pro AI, mizí jen z lišty.
- **Bod 3 – sekce „Položky kresby“ ve Vlastnostech (drobnost):** „ani nevím, na co to tam je … já bych to
  zrušil úplně“. Zrušit sekci; „proč“ (základ 11) zůstává v Nastavení zobrazení (buňka tabulky).
- **Bod 5 – Ukázky (drobnost):** „zruš tu strašnou spoustu ukázek, už dávno nejsou potřeba“. Rozhodl Code:
  tlačítko a seznam Ukázky z lišty pryč; odkazy `?ukazka=` zůstávají (testy a odkazy ke schválení).
- **Později:** vlastnosti jednotlivých objektů („pro každý objekt jiné, složité, zatím necháme“).
