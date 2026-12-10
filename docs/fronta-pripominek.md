# Fronta připomínek uživatele (čekají na další balík)

Připomínky k jiným částem programu, než na které se právě pracuje (WIP 1, `docs/pracovni-postup.md`).
Pořadí určuje koordinátor s uživatelem; hotovou položku smaž (commit „fronta připomínek: …“).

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

## PR1210-1 – Výkres obkladu: orientační půdorys se značkami stěn (2026-12-10) – funkce, čeká na volné místo ke schválení

- Uživatel doslova: „chci aby u vykresu obkladu byl i zjednoduseny pudorys (pouze steny) na kterem by byly
  vyznacene steny pismeny tak jak jsou oznacene ted jednotlive pohledy na vykresu obkladu. nekdy je totiz
  tezke se v tom orientovat.“
- Přiložený náčrt: místnost 1.02 se šedými stěnami bez šrafy, uvnitř u každého líce stěny písmeno (A–H,
  i obě strany a čelo krátké příčky: B, C, D), uprostřed razítko místnosti (číslo, název, plocha).
- Co z toho plyne: na výkrese obkladu přibude malý orientační půdorys místnosti – jen stěny (jednotná výplň),
  písmena líců shodná s označením pohledů na výkrese, razítko místnosti. Písmena a pohledy z jednoho zdroje,
  ať se nemohou rozejít. Grafika přes funkci grafiky (styl pohledu), ne pevné čáry.
- Souvisí: `docs/navrh-ovladani-vykresu-obkladu.md`, `docs/STAV-povrchy.md`; session `vykres-obkladu`.

## PR1210-2 – Výkres obkladu: volné rozmístění pohledů a legendy (2026-12-10) – funkce, spolu s PR1210-1

- Uživatel doslova: „chci mit moznost si jednotlivymi pohledy pohybovat, protoze kdyz to budu chtit dat na
  vykres, tak se to nemusi jednoduse vejit. to same plati pro legendu“
- Co z toho plyne: pohledy na stěny (A, B, …), legenda a nový orientační půdorys (PR1210-1) jsou na výkrese
  obkladu samostatné výřezy, které jde tahem přesunout; poloha se uloží (příkaz s Undo, i pro AI).
  Výchozí rozmístění zůstane automatické; volba „Rozmístit znovu automaticky“ vrátí výchozí.
  Standard: výřezy na výkresovém listu v Revitu / Archicadu.
- Souvisí: `docs/navrh-ovladani-vykresu-obkladu.md` (rozmístění výřezů tam zatím není).
