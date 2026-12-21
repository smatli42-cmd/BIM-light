# Standard ruční skici nábytku pro AI

Platí od 2026-12-16 (pokyn uživatele: „chci už teď stanovit jasná pravidla, nejasnosti se časem doladí“).
Cíl: fotka ruční skici na papíře → AI → model v BIM-light, bez překreslování v AutoCADu. Skica není v měřítku –
**rozměr vždy z čísla, nikdy z kresby.**

## 1. Barvy

| Barva | Co se jí kreslí |
|---|---|
| **černá** | jen dílce nábytku (desky, lamely, nohy, lišty) |
| **červená** | kóty: kótovací a vynášecí čáry, značky konců, čísla rozměrů, R oblouků |
| **modrá** | text: označení, názvy dílců, materiály, poznámky, odkazové šipky |
| **zelená** (nebo tužka) | okolí: stěna, podlaha, strop, spotřebiče, židle, pomocné čáry |

Jen černá propiska: kóty s šikmou značkou na koncích a číslem nad čárou, okolí šrafou nebo čárkovaně, text
velkým písmem. AI pak čte opatrněji a ptá se víc.

## 2. List a pohledy

1. Jeden atyp = jeden list (fotka). Nahoře **označení** (např. A4) a název; sestava: A4.1, A4.2…
2. Každý pohled podepsat slovem: **PŮDORYS**, **ČELO** (jak stojím před nábytkem), **ŘEZ** nebo **BOK**.
3. Pohledů tolik, aby z nich šly pochopit všechny rozměry. Jednoduchá skříň: stačí čelo a chybějící rozměr
   napsat textem („hloubka 600“). Složitější tvar: víc pohledů, u zakřivení vždy půdorys.

## 3. Kóty

1. Čísla v **mm bez jednotky**. Celková kóta + řetězec dílčích kót, řetězec se musí sečíst na celek.
2. Řetězec **včetně tlouštěk** desek (18 682 18 114 18). Když se tloušťky nepíšou, napsat k řetězci **„světle“**
   (mezi líci dílců) a tloušťku desek jednou do textu.
3. Každý rozměr jen jednou. Žádné „cca“ ani rozsahy (150–300) – místo toho jedno číslo nebo **„dle výrobce“**.
4. Kóty **mezi prvky** (řetězce) jsou běžné; od **podlahy** (čistá podlaha = 0) jen celková výška a co se
   k podlaze vztahuje (sokl, osa tyče). Vodorovně od **líce stěny** nebo od kraje nábytku – napsat od čeho.
5. **Kóta na osu** dílce: u konce kóty napsat **„osa“** (jinak kóta jde k líci).
6. **EQ** místo čísla = stejné **volné mezery** mezi dílci (světle, tloušťky desek se odečtou) – např. vnitřní
   výška 1 500, 5 polic 18, řetězec 6 × EQ → mezery 6 × 235. EQ se dá kombinovat s čísly (300 EQ EQ), stejně
   platí text „rovnoměrně“. Stejné rozteče os jen s poznámkou **„EQ osa“** (pak krajní mezery vyjdou jinak než
   prostřední).
7. Oblouk: **R** + kde začíná a končí (kóta k bodu napojení) nebo střed. Zkosení: dvě kóty.
8. Číslice: sedmičku **přeškrtnout**, jedničku jako svislou čáru. Nejisté číslo radši zakroužkovat a připsat
   slovy.

## 4. Text (modře)

1. Dílce pojmenovat slovy programu: bok, dno, strop, záda, police, příčka, dvířka, zásuvka, čelo, sokl,
   pracovní deska, lišta, noha, lamela.
2. Materiály krátkým seznamem: **dílec – materiál – tloušťka – dekor – hrana** (např. „deska – LTD 18 – dub –
   ABS 2“). „Ostatní dílce“ = výchozí řádek.
3. Opakované prvky čísly: „5 polic rovnoměrně“, „lamely 27 × 13 á 40“, „4 nohy, 50 od kraje“.
4. Co se neví: **„?“** nebo „dle výrobce“ – AI se zeptá, nehádá.

## 5. Fotka

Kolmo nad listem, celý list v záběru, denní světlo bez stínu, ostře; jedna skica na fotku. Sken je lepší než
fotka.

## 6. Jak AI se skicou pracuje

1. Přečte skicu a vrátí tabulku **„co jsem přečetl“** (dílce, rozměry, materiály) + otázky na všechno, co
   chybí nebo si odporuje (nesečtený řetězec, chybějící R, nečitelné číslo). Nic nedomýšlí z měřítka kresby.
2. Uživatel tabulku potvrdí nebo opraví.
3. AI postaví model přes MCP v jedné dávce (`ai_batch`, jeden krok Zpět) a ukáže snímek čela, půdorysu a 3D.
4. Reálné skici klientů se do repa nikdy neukládají (repo je veřejné).

## 7. Jak AI čte jednoduchou skicu (výchozí pravidla)

Platí od 2026-12-21. Je to **výchozí sada**, kterou upřesňujeme po každém testu – chyba v modelu se řeší
upřesněním pravidla a novým postavením, **ne** změnou programu. Co se nakreslí jinak, má přednost před
výchozím pravidlem. Co pravidla nepokrývají, AI napíše do „co jsem přečetl“ jako otázku.

### 7.1 Pokyny uživatele (2026-12-21, doslova)

1. „otvirani se kresli tak ze cary se spojuji tam kde je madlo“
2. „Prostredni skrinka nema byt vysunuta zaroven s dvirky ale korpusy musi byt zarovnane pokud neni urceno jinak v nakresu“
3. „sokl … ma to byt pouze spolecny sokl zepredu“

### 7.2 Pravidla a jak se splní (příkazy a parametry programu)

| # | Pravidlo | Příkazy a parametry |
|---|---|---|
| 1 | **Otevírání dvířek.** Čáry (plná = otevřená, čárkovaná = směr křídla) se sbíhají na straně madla; **závěsy jsou na opačné straně**. Madlo vlevo → závěs vpravo. | `cabinet.create` `doors: 1`, pak **`cabinet.setSpace` `{ path: [], front: "door", hinge: "left" \| "right" }`** (strana závěsu při pohledu zepředu; `hinge` z `cabinet.create` se do dvířek nepřenese). Příklad A04: čáry se sbíhají vpravo → madlo vpravo, `hinge: "left"`. Madlo: `cabinet.setHandle` (`orient`, `place`, `side`, `edge`). |
| 2 | **Korpusy v sestavě jsou zarovnané** do jedné roviny vpředu i vzadu; předstupují jen čela (dvířka, zásuvky), pokud skica neříká jinak. Skříň bez čel (police) má korpus stejně hluboký jako sousedé, ne o tloušťku čela delší. | Ověřeno na A04: `depth` je **včetně čel**, korpus začíná 18 mm za přední hranou. Čelní skříň: `depth` = hloubka korpusu + tloušťka čela (18). Otevřená skříň bez čel: `cabinet.create` s `depth: 582` a `point.y: 18` (o tloušťku čela menší a o tolik dozadu), aby **zadní líc i líc korpusu** seděly se sousedy. Kontrola: půdorys a 3D, líce korpusů v jedné čáře. |
| 3 | **Společný sokl** je jen **čelní deska** přes celou řadu. Žádné vratky ani boky, pokud nejsou nakreslené. Skříně na soklu **stojí** (boky končí nad soklem, nesahají k podlaze). | Skříním `plinth: 0` a **`elevation: <výška soklu>`** (korpus stojí na soklu, `height` = celek − sokl) a **ne** `plinthStyle`; společný sokl `assembly.addSharedPart` `{ kind: "plinth", returns: "none", height: <výška soklu>, overhang: 50 }` (ověřeno A04: deska 16 mm, 1800 × 100, 50 mm za líc korpusu; `overhang` = zapuštění v mm, 0 = líc s korpusem). Hloubka vratek `depth` se nepoužívá (bez vratek). Bez společného dílu (jednotlivé skříně): `plinth` + `plinthStyle: "flush"`. |

### 7.3 Potvrzené výchozí předpoklady (testy 1 a 2)

| Předpoklad | Jak se splní |
|---|---|
| Svislá kóta, která sahá **pod sokl** (od podlahy), je **výška včetně soklu**. | `height` = kóta; sokl uvnitř: `plinth` / `returns`. |
| Šířky bez kót jsou **shodné** (celek ÷ počet). | `width` každé skříně = celek ÷ počet. |
| Police bez označení jsou **stavitelné a rozložené rovnoměrně**. | `shelves: n` (stejně rozložené), polic je o jednu méně než přihrádek. |
| Zásuvky bez kót jsou **stejně vysoké**. | `cabinet.splitSpace` na stejné díly + `cabinet.setSpace` zásuvky; stejné výšky `cabinet.setSpaceSize` jen u jiné výšky. |
| **Kroužek = knoflík, silná čára = madlo** (tyčové svislé). | `cabinet.setHandle` / `cabinet.setFront` `handle` (knoflík / tyčové madlo). |
| Desky **18 mm**, **výchozí dekor programu**. | `thickness: 18` (výchozí), materiál a dekor se neurčují (`cabinet.setRole` jen při zadání). |

### 7.4 Postup stavby sestavy

1. Skříně: `cabinet.create` (rozměry z 7.2 a 7.3), čela a přihrádky, madla.
2. `assembly.create` ze skříní (zleva doprava), pak společné díly `assembly.addSharedPart`.
3. Vše v jedné dávce `ai_batch begin` … `commit`; kontrola `app_capture` 3D a `app_state` bez chyb.
