# Stav – chyby v příkazech a geometrii (opravy z revize, kolo 8)

Zdroj: nálezy 08-2, 09-1, 09-3, 18-1, 25-1, 28-1, 39-1, 51-3 v `docs/revize/`. Hotovo 2026-12-04.
K vyzkoušení: `?ukazka=rozdeleni-steny`, `?ukazka=zabradli-hrana-desky`; nápověda Prvky stavby › Tvary stěny
(Rozdělení stěny a co na ní visí), Zábradlí (Jak na to), Začínáme › Kontrola modelu (Nevykreslené prvky).
Uložený tvar modelu ani `SCHEMA_VERSION` se nezměnily. Všech osm nálezů při ověření proti dnešnímu kódu
platilo (51-3 jen zbytkem – většinu vyřešilo kolo 4).

## Nové: upozornění příkazu (`notes`)

Navázaný přepočet (to, co se po příkazu dopočítá samo), který cestou něco smaže, to vrátí jako větu.
Sandbox ji ukáže jako hlášku, AI ji dostane v odpovědi nástroje (`notes`). Model se tím nemění. Používá ho
elektro (39-1), zábradlí na hraně desky (25-1) a přenos změny skupin (08-2).

## Nález po nálezu

**18-1 čistá plocha desky** – *bylo:* odečítala se celá plocha každého otvoru, i když z desky vyčníval nebo
ležel přes dvě desky (plocha i objem ve výkazu vycházely menší, i záporné). *Teď:* čistá plocha = plocha
půdorysu desky po vyříznutí otvorů (`slabNetArea`), výkaz u otvoru počítá jen část uvnitř desky
(`openingAreaIn`).

**09-1 vložení stěn ze schránky** – *bylo:* `wall.paste` bral popis stěny bez kontroly; lichoběžník, obrys
a horní profil se ztrácely nebo vznikla stěna s nesmyslnou výškou. *Teď:* popis se kontroluje stejnými
schématy jako `wall.create` (výška, profil, stav, lichoběžník, obrys, otvory), neplatný popis odmítne celý
příkaz (`commands/wall/paste.ts`).

**39-1 elektro při zániku nebo zkrácení stěny** – *bylo:* náhradní stěna se hledala jen mezi nově vzniklými;
jinak prvek tiše zmizel, nebo po zkrácení stěny zůstal viset ve vzduchu. *Teď:* hledá se mezi všemi stěnami
podlaží (nové mají přednost, stará musí bod obsahovat); když pod prvkem žádná stěna není, zanikne a příkaz
to ohlásí („Se stěnou zanikl 1 elektro prvek (Zpět ho vrátí).“).

**28-1 kóta s neplatným odkazem** – *bylo:* měření vyhodilo výjimku; vadná kóta vynechala celou zarovnanou
řadu a zablokovala příkazy jako porušený zámek. *Teď:* hodnota je „nelze“ (`NaN`), kóta se nekreslí a je
v seznamu Nevykresleno s důvodem; z řady vypadne jen ona; není porušením zámku; `dimension.list` vrací
`value: null` a `problem`.

**51-3 řetěz stěn** – *bylo:* Zpět a Backspace v řetězu opravilo kolo 4 (50-2, 50-3); zbylo: stěnu řetězu
smazanou jiným příkazem mezi kliky (AI, info box) řetěz dál držel a další úsek se odmítl. *Teď:* řetěz se před
dalším úsekem srovná s modelem (`wall-chain.ts` `syncChain`).

**25-1 zábradlí na hraně desky** – *bylo:* úsek je uložený čísly bodů obrysu; po přidání nebo ubrání bodu,
jiném začátku obrysu nebo zrcadlení desky zábradlí přeskočilo na jiné hrany. *Teď:* čísla se po změně obrysu
přepočítají podle polohy bodů (`railing/edge-remap.ts`), zrcadlení desky i kopie pořadí prohodí; úsek,
jehož hrany zanikly, zanikne s hláškou.

**09-3 rozdělení stěny** (`wall.split`, vybourání úseku, oříznutí uprostřed) – *bylo:* nová část nebyla ve
skupině původní stěny (v propojených instancích se stěna zkrátila); kóta k čelu na konci měřila jen první
část, čára příčné kóty uskočila, značka typu a vazba desky zůstaly jen u první části, pozednice se zkrátila.
*Teď:* `wall/split-refs.ts` (opak `merge-refs.ts`): nová část je ve skupině, kóty měří totéž na stejném
místě, značka, elektro, zakončení trámu a vetknuté schodiště patří části, u které leží, deska má ve vazbě obě.

**08-2 přenos změny skupin** – **částečně.** *Bylo:* přenos nahradí prvky ostatních instancí kopiemi; kóty
a značky, které na nich visely a nebyly členy skupiny, zmizely bez hlášky. *Teď:* příkaz to ohlásí („Přenos
změny do propojených skupin smazal 2 kóty nebo značky, které nebyly součástí skupiny (Zpět je vrátí).“).
Zachování id prvků je odložené – viz Otevřené.

## Rozhodl Code (k potvrzení)

1. **Upozornění příkazu** je věta v odpovědi, ne dialog; příkaz proběhne a Zpět vše vrátí (Revit varuje
   stejně). Hláška přijde i při přímém smazání stěny se zásuvkou.
2. **18-1:** překrývající se otvory se odečtou jednou; plocha otvoru ve výkazu desek = část uvnitř desky.
3. **09-1:** otvor v popisu stěny musí mít polohu, šířku, výšku a parapet; nic se nedoplňuje potichu.
4. **39-1:** nová stěna je náhradním hostitelem do vzdálenosti své tloušťky + 1 mm od referenční čáry; stěna,
   která už stála, jen když bod leží v jejím těle (± 1 mm). Strana líce se určí znovu podle polohy.
5. **39-1:** prvek za koncem zkrácené stěny bez jiné stěny pod sebou zanikne (stěna → elektro) a ohlásí se.
6. **28-1:** vadná kóta nic nezamyká a z řady vypadne jen ona (mění bod 3 v `STAV-odolnost-kresby.md`, který
   byl také k potvrzení). Příkaz, který ji má změřit (nastavit hodnotu), se odmítne s hláškou.
7. **51-3:** smazaná poslední stěna řetězu → další úsek se napojí podle polohy; smazaná první stěna → obrys
   na ni uzavřít nejde a řetěz se počítá od aktuálního bodu.
8. **25-1:** data se nemění (dál čísla bodů). Bod přidaný uvnitř úseku do zábradlí patří. Zábradlí
   s jediným úsekem, jehož hrany zanikly, zanikne celé.
9. **25-1:** když se počet bodů nezmění, žádný bod nezůstal na místě a posun není pro všechny stejný
   (nejde poznat, co se stalo), čísla zůstanou.
10. **09-3 kóty:** čelo na konci → nová část; líce a osa zůstanou u první části; kótovací čáry se nepohnou.
    Délková kóta líce zůstane u první části a měří jen ji (zamčená rozdělení zastaví jako dosud). Úhlová
    kóta přejde na část, která od vrcholu míří stejným směrem.
11. **09-3 značky:** značka typu patří části, u které leží; druhá část vlastní nedostane. Popis skladby
    a výškové kóty v řezu patří části, kterou řez protíná (jinak první). Kóta terénu u rohu na konci → nová.
12. **09-3 deska podle stěn** má ve vazbě obě části; obrys tím dostane v místě rozdělení bod (tvar stejný) –
    souměrně se sloučením, kde bod zaniká.
13. **09-3 pozednice** na koruně dělené stěny zůstane celá na místě jako volný trám (vazba by ji zkrátila
    na první část). Zakončení trámu → část u konce trámu, vetknuté schodiště → část u jeho středu.
14. **09-3 povrchy:** přepis povrchu a počátek spárořezu na líci platí pro obě části, čelo na konci jde
    s novou. Nová část je vyloučená z instance skupiny tam, kde byla vyloučená původní stěna.

## Testy

- `slab-opening/net-area.test.ts` (4), `commands/wall/paste.test.ts` (5), `electro/rehost.test.ts` (5),
  `dimension/invalid.test.ts` (5), `railing/slab-edge-follow.test.ts` (10), `commands/wall/split-refs.test.ts`
  (10), `group/follow-notes.test.ts` (3 + 1 očekávané selhání) – názvy „revize NN-N: …“, po opravě vždy
  kontrola celistvosti.
- Sandbox: `session/history-tools.test.ts` (2 nové, 51-3), `session/notes.test.ts` (hláška).
- Scény: `samples/chyby-prikazu-sample.test.ts` (3). AI: `ai/scenario-command-fixes.test.ts` (2, i `notes`).
- Prohlížeč: `e2e/chyby-prikazu.spec.ts` (2).

## Otevřené

- **08-2 zachování id při přenosu skupin (odloženo, čeká na rozhodnutí uživatele).** Dnes platí
  `STAV-skupiny.md`, Rozhodl Code 3 (přenos = smazat a zkopírovat, nová id). Tím v ostatních instancích
  zanikají kóty ven ze skupiny, značky typu, popisy v řezech, vazby desek, skrytí v pohledech a mění se
  GlobalId (základ 1). **Návrh:** párovat prvky zdrojové a cílové instance podle pořadí členů a záznam cílového
  prvku přepsat (id zůstane); kopírovat jen prvky, které přibyly, mazat jen ty, které ubyly. Potřebuje mapu
  id z kopie (`group/copy.ts`, `storeys.ts`), přepis odkazů uvnitř instance a vnořené skupiny – odhad 1–2 dny.
  Test: `group/follow-notes.test.ts`, „revize 08-2 (odloženo)“ (`it.fails`).
- **Kóta k hraně desky** (odkaz číslem hrany) se po rozdělení nebo sloučení stěny pod deskou vázanou na
  stěny může posunout o hranu (obrys získá / ztratí bod). Návrh: přepočet čísel podle polohy jako u zábradlí.
- **Pozednici** by šlo rozdělit se stěnou na dvě; teď zůstane volná (Rozhodl Code 13).
- **39-1:** zrcadlení stěny s volbou nahradit (`wall.copy` + `replace`) neověřeno – elektro maže kaskáda.
- **25-1:** zrcadlení desky, jejíž body leží přesně na ose zrcadlení, neověřeno testem.
- **09-3:** kóta po oblouku (`arc`) a rozdělení obloukové stěny neověřeno testem.
- **28-1:** 3D okno a výkazy s vadnou kótou neověřeny (jako v kole 6).
