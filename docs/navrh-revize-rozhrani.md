# Návrh revize rozhraní (řada R) – průzkum a návrh ke schválení

Stav: **návrh 2026-12-17, čeká na schválení uživatelem.** Kód aplikace se tímto dokumentem nemění.
Podnět uživatele 2026-12-16: „grafika už začíná být neúnosná“ – první pořádná revize vzhledu i logiky
ovládání celého programu. Závazný rámec zůstává `docs/koncepce-rozhrani.md` (rozložení A–G, princip
Ardit Designer, rozhodnutí uživatele z 2026-11-25/26); tento návrh říká, kde se od něj program za tři
týdny vývoje odchýlil a jak ho vrátit do jednoho systému.

## 0. Shrnutí

- **Pět hlavních nálezů:** (1) na notebooku 1366 × 768 se nevejde horní lišta ani paleta nástrojů;
  (2) program má pět různých palet nástrojů (hlavní, Editor 2D, výkres, razítko, skříň) a každá vypadá
  i funguje jinak; (3) lišta příkazů má 27 ikon bez skupin a se zdvojenými názvy; (4) při práci na
  výkrese nebo razítku zůstává vlevo info box a paleta půdorysu, vlastnosti výkresu jsou v pruhu uvnitř
  okna; (5) pět stylů tlačítek, tři druhy oken a ~25 velikostí písma – barvy a rozměry nejsou na jednom
  místě (38 pevných barev mimo `theme.css`).
- **Cíl:** stejné rozložení A–G jako v koncepci, ale dotažené: jedna komponenta palety, jedna kostra
  okna (dialogu), jeden panel vlastností pro všechno, co je aktivní, a jeden soubor proměnných vzhledu
  hlídaný testem.
- **Etapy R0–R8**, celkem ~8–9 pracovních dní; každá za přepínačem `?flags=` nebo jako náhled.
- **Otázka na konci (část 10):** vidět revizi po etapách, nebo najednou jako jeden náhled.

## 1. Jak průzkum proběhl

- Živý web (verze ze 17. 12.), světlý i tmavý motiv, okno 1600 × 900 a notebook 1366 × 768, scény
  `?ukazka=dum`, `ed5`, `atyp-a1`, `nastaveni-zobrazeni-okno`, `vykresy`. Snímky jsou ve složce
  [navrh-revize-rozhrani-snimky/](navrh-revize-rozhrani-snimky/) (zmenšené na 1280 px).
- Kód: 44 souborů stylů (`apps/web/src/styles`, 5 765 řádků), `theme.css` se 73 proměnnými.
- Praxe: koncepce Arditu ze snímků uživatele (2026-11-25, zapsáno v koncepci); veřejná stránka
  designer.ardit.cz popis ovládání ani nápovědu nemá, proto část 9 žádá snímky. Revit a Archicad podle
  jejich běžného rozhraní (část 4).

| Snímek | Co ukazuje |
|---|---|
| [01](navrh-revize-rozhrani-snimky/01-hlavni-okno-svetle.jpg), [02](navrh-revize-rozhrani-snimky/02-hlavni-okno-tmave.jpg) | hlavní okno světlé a tmavé, 1600 × 900 |
| [03](navrh-revize-rozhrani-snimky/03-hlavni-okno-1366.jpg) | totéž na notebooku 1366 × 768 |
| [04](navrh-revize-rozhrani-snimky/04-zobrazeni-nabidka.jpg), [06](navrh-revize-rozhrani-snimky/06-soubor.jpg), [16](navrh-revize-rozhrani-snimky/16-nabytek-menu.jpg) | nabídky Zobrazení ⋯, Soubor, Nábytek |
| [07](navrh-revize-rozhrani-snimky/07-editor-2d.jpg) | Editor 2D (profil Vlys 60) |
| [08](navrh-revize-rozhrani-snimky/08-editor-skrine.jpg) | editor skříně (atyp A20) |
| [09](navrh-revize-rozhrani-snimky/09-nastaveni-zobrazeni.jpg) | okno Nastavení zobrazení |
| [10](navrh-revize-rozhrani-snimky/10-vykres.jpg), [11](navrh-revize-rozhrani-snimky/11-organizator.jpg), [12](navrh-revize-rozhrani-snimky/12-razitko.jpg) | výkres, Organizátor, razítko |
| [13](navrh-revize-rozhrani-snimky/13-editor-typu.jpg) | Editor typů |
| [15](navrh-revize-rozhrani-snimky/15-vyber-steny.jpg) | vybraná stěna, info box a karta prvku |
| [17](navrh-revize-rozhrani-snimky/17-vrstvy.jpg) | panel Vrstvy |
| [18](navrh-revize-rozhrani-snimky/18-3d.jpg) | půdorys + 3D vedle sebe |

## 2. Soupis – co kde dnes je

| Oblast | Dnes | Koncepce |
|---|---|---|
| A horní lišta | 16 prvků: Soubor, název projektu, 5 sad jako segmenty (Studie, Projekt, Elektro, Nábytek, Projekt – kóty v m), štítek „styl: …“, ozubené kolo (Nastavení zobrazení), Zpět, Znovu, Nastavení ▾, **Nábytek**, Ukázky, ? (lekce), podklad, motiv, „Aa Střední“ | název, sady, Zpět/Znovu, soubor, motiv, nápověda |
| B lišta příkazů | 27 ikon v jedné řadě, 4 oddělovače, bez popisků; BIM úpravy i 2D úpravy (oříznout, zaoblit, odsadit…) | úpravy výběru ve skupinách, varianty pod ▾ |
| C paleta | 30 nástrojů ve **2 sloupcích** (~96 px), modelování, anotace a 2D bez oddělení skupin | 1 sloupec 40 px, tři skupiny |
| D info box | dobrý základ (sekce, (i), Instance/Typ); bez výběru textová tlačítka přes celou šířku | ano |
| E okna | záložky, hlavička (pohled ▾, měřítko); 3D má vlastní třířádkovou lištu; výkres a razítko mají paletu a vlastnosti **uvnitř** okna | jedna hlavička okna |
| F Obsah + F' | Obsah (Projekt / Pohledy / Výkresy / Export – zašedlý); F' 10 sekcí: Obsah, Informace o projektu, Vrstvy, Editor typů, Materiály, Povrchy, Šrafy, Knihovna 2D, AI, Nápověda | Obsah + sekce |
| G spodní lišta | 14 položek + „Zobrazení ⋯ +1“ (20 voleb), „Kóty do“, nápověda nástroje, souřadnice | ano |
| Okna (dialogy) | Nastavení zobrazení (přes celé okno), Editor typů (přes celé okno), Organizátor (střed), editor skříně (v okně pohledu), Editor 2D (celá obrazovka s vlastní paletou, hladinami a stavovou lištou F3–F11) | okno složitého prvku |

## 3. Nálezy podle závažnosti

### Vážné – brání práci nebo mate pokaždé

1. **Notebook 1366 × 768 se nevejde** ([03](navrh-revize-rozhrani-snimky/03-hlavni-okno-1366.jpg)).
   V liště A jsou uříznuté Soubor, Nastavení, Nábytek a Ukázky („Soubc“, „Náby“); paleta se přepne do
   jednoho sloupce a spodní nástroje nejsou vidět ani na posun; záložka okna je „1.… · praco…“.
   Lišta A roste s každou novou sadou (pět segmentů), takže se to bude zhoršovat.
2. **Pět palet nástrojů, pět chování.** Hlavní paleta (2 sloupce, bez nadpisů skupin), Editor 2D
   (skupiny s nadpisy Kreslit / Šrafy / Blok / Upravit / Text / Kóta – nejsrozumitelnější), výkres
   a razítko (svislá dvousloupcová paleta **uvnitř plátna**, jiné pořadí), editor skříně (čtyři vodorovné
   řady ikon nad plátnem), 3D (vlastní lišta). Tytéž příkazy (Oříznout, Zaoblit, Odsadit, Pole…) jsou
   v hlavní liště B, v paletě Editoru 2D i v paletě výkresu – pokaždé jinde a jinak velké.
3. **Lišta příkazů B: 27 ikon bez skupin**, vedle sebe BIM úpravy a 2D úpravy. Matoucí dvojice názvů:
   „Rozdělit“ dvakrát; „Spojit prvky“ a „Spojit“; „Otočit“ a „Otočit (i referencí)“; „Změnit velikost“
   a „Měřítko (i referencí)“; „Pole“, „Polární pole“ a „Mřížka“ zvlášť. Koncepce (B) přitom předepisuje
   skupiny a varianty pod ▾.
4. **Kontext se nepřepíná** ([10](navrh-revize-rozhrani-snimky/10-vykres.jpg),
   [12](navrh-revize-rozhrani-snimky/12-razitko.jpg)). Na výkrese a v razítku zůstává vlevo info box
   „Výběr – Vybírat stěny / Označit všechny stěny“ a paleta modelování, které tam nic nedělají; vlastnosti
   výkresu a razítka jsou ve třetím sloupci uvnitř okna (s nativními šedými tlačítky). Revit i Archicad
   ukazují vlastnosti výkresu ve stejném panelu jako vlastnosti stěny.
5. **Horní lišta míchá tři úrovně** – aplikaci (motiv, velikost, podklad), projekt (Soubor, Nastavení ▾)
   a jednu funkci (**Nábytek**). Slovo „Nábytek“ je v ní dvakrát s jiným významem (sada stylu a knihovna
   nábytku). Nápověda je na dvou místech (? nahoře, Nápověda v F'), „Nastavení ▾“ nahoře a „Informace
   o projektu“ v F' se překrývají.

### Nepřehledné – zdržuje a působí neuspořádaně

6. **Pět stylů tlačítek:** plné modré (aktivní), zaoblené obrysové (info box), šedé nativní (výkres:
   Upravit, Nové razítko; razítko: Duplikovat, Smazat razítko, Hotovo), modré textové odkazy (Vrstvy:
   Uložit jako…, Přejmenovat, Přepsat, Smazat), segmenty (sady, Jednoduché/Podrobné). Akce „Smazat“ je
   jednou odkaz, jednou šedé tlačítko, jednou obrysové.
7. **Nabídky dvojího druhu:** Soubor ([06](navrh-revize-rozhrani-snimky/06-soubor.jpg)) a Nábytek
   ([16](navrh-revize-rozhrani-snimky/16-nabytek-menu.jpg)) mají každou položku jako samostatné tlačítko
   s rámečkem; Zobrazení ⋯ ([04](navrh-revize-rozhrani-snimky/04-zobrazeni-nabidka.jpg)) má správné
   řádky s ikonou, textem a zkratkou vpravo. V nabídce Nábytek je štítek „šablona“ uříznutý.
8. **Okna bez společné kostry:** čtyři umístění (přes celé okno, střed, v okně pohledu, celá obrazovka),
   ~14 různých hlaviček v kódu (`-head`, `-title`, `ed2-head`, `we-title`, `hc-head`…), dvě patičky
   (`.dialog-buttons` 5×, `.dialog-actions` 2×), „Hotovo“ jednou vpravo dole, jednou v řadě vlevo.
9. **Editor skříně je přeplněný** ([08](navrh-revize-rozhrani-snimky/08-editor-skrine.jpg)): čtyři řady
   ikon, název „A20 Šatní skříň atyp“ přetéká přes tlačítka, tlačítka nahoře se nevejdou („Výkres aty“),
   sbalovací „Skříň“ jako samostatná krabička, info box vlevo s dlouhými zalomenými řádky („kreslí se ·
   patro 1 · výchozí pro podrobnost hrubá · položka…“). Řešit až po sloučení etapy A3d (část 6, R7).
10. **Rozměry a písmo bez systému:** tlačítka 26, 27, 33, 34, 36 a 41 px (koncepce: paleta 34, lišty 36);
    ~25 velikostí písma (1.04rem, 1.105rem, 0.92em, 9px, 10px…); zaoblení 2, 3, 4, 6 px a 0.3rem mimo
    tokeny `--r-sm/--r/--r-lg`; 38 pevných barev a 8 `rgba` mimo `theme.css` (nejvíc `panels.css` 11);
    35 vložených stylů (`style={{…}}`) ve 29 souborech.
11. **Uříznuté texty:** název projektu „Ukázka –…“, štítek stylu „st…“, „Kóty a popisky – stu…“, nápověda
    nástroje ve spodní liště, záložky oken; v Editoru 2D pětkrát „Kóty a popisky …“ bez rozlišení.
12. **Duplicity cest:** Materiály (sekce F' i záložka Editoru typů), Nastavení zobrazení (ozubené kolo
    v A, Zobrazení ⋯, odkaz pod Vrstvami), nápověda (? a sekce F'), 2D nástroje (hlavní paleta, Editor 2D,
    výkres). Druhá cesta není chyba, ale každá vypadá jinak.

### Drobnosti

13. Bubliny delší než „název – zkratka“ (Měřit; „Kreslit (tečny, mnohoúhelník…) – Tečný oblouk“) a zdvojená
    „Šrafa klikem do oblasti – Šrafa klikem do oblasti“.
14. Karta prvku po podržení myši zakrývá vybranou stěnu a její uzly
    ([15](navrh-revize-rozhrani-snimky/15-vyber-steny.jpg)).
15. Záložka Export je zašedlá „(připravujeme)“ v Obsahu i v Organizátoru – zabírá místo bez užitku.
16. Info box bez výběru: Popisy a Kontrola jsou široká textová tlačítka – vypadají jako hlavní akce
    programu, i když jde o občasné příkazy.
17. Tmavý motiv ([02](navrh-revize-rozhrani-snimky/02-hlavni-okno-tmave.jpg)) funguje a kresba je čitelná;
    pevné barvy mimo `theme.css` (bod 10) jsou hlavní riziko, že se nějaké okno v tmavém motivu „rozsvítí“.

## 4. Jak to dělá praxe

| | Ardit (princip od uživatele) | Revit | Archicad |
|---|---|---|---|
| Nástroje | paleta vlevo, skupiny | pás karet nahoře (Architecture, Annotate…) | Toolbox: jeden sloupec, skupiny Design / Documentation, sbalitelné |
| Vlastnosti | info box vlevo, podle nástroje i výběru | paleta Properties – prvek, **nebo aktivní pohled / výkres**, když nic není vybráno | Info Box nahoře, podle nástroje / výběru |
| Úpravy výběru | lišta příkazů | kontextová karta „Modify \| Stěny“ (objeví se při výběru) | Edit menu + Pet palette u kurzoru |
| Projekt | Obsah vpravo | Project Browser | Navigator: Project Map, View Map, Layout Book, Publisher |
| Zobrazení | spodní lišta rychlých voleb | View Control Bar dole v každém okně | Quick Options dole |
| Okna | — | Options / Type Properties: strom nebo seznam vlevo, obsah, OK/Zrušit vpravo dole | Settings dialogy stejné kostry |

Společné z praxe (a co z toho beru):

- **Jedna paleta nástrojů** se skupinami a jednotným chováním; v jiných editorech (Archicad: editor
  profilů, výkres) se mění jen sada nástrojů, ne vzhled palety.
- **Jeden panel vlastností**, který ukazuje to, co je aktivní: nástroj, výběr, a když nic – pohled nebo
  výkres.
- **Úpravy výběru ve skupinách**; vzácné varianty pod šipkou, ne vedle sebe.
- **Dialogy jedné kostry**: hlavička s názvem, seznam vlevo, obsah, tlačítka vpravo dole.
- Nastavení aplikace (motiv, velikost písma) bývá v jedné nabídce, ne jako tři tlačítka v liště.

## 5. Cílový stav

### 5.1 Rozvržení okna

```
┌A──────────────────────────────────────────────────────────────────────────────┐
│ BIM-light  Soubor ▾  Název projektu…   Sada: Studie ▾   ↶ ↷      Nastavení ▾  ? ▾ │
├B──────────────────────────────────────────────────────────────────────────────┤
│ 🔍 │ Přesunout Kopírovat Otočit▾ Zrcadlit │ Pole▾ Zarovnat▾ │ Upravit 2D▾ │ Měřit │ Skupina │
├C─┬D───────────┬E──────────────────────────────────────────────┬F───────────┬F'┤
│↖ │ Info box   │ [1.NP · pracovní]  pohled ▾  styl ▾  1:100 ▾  │ Obsah       │☰ │
│──│ (nástroj,  │                                                │ (strom)     │▤ │
│▭ │  výběr,    │                plátno                          │             │◫ │
│⌂ │  nebo      │                                                │             │✦ │
│… │  pohled /  │                                                │             │? │
│──│  výkres)   │                                                │             │  │
│T │            │                                                │             │  │
├G─┴────────────┴────────────────────────────────────────────────┴─────────────┴──┤
│ zoom │ okna │ podlaží pod │ přichytávání │ mřížka │ vrstvy │ … │ Zobrazení ⋯ │ X Y │
└──────────────────────────────────────────────────────────────────────────────────┘
```

**A – horní lišta (aplikace a projekt, nic z jednotlivých funkcí):**

- Vlevo Soubor ▾, plný název projektu (zkracuje se až jako poslední), **Sada: Studie ▾** – jeden
  rozbalovací seznam místo pěti segmentů (rozhodnutí 11.3 platí: sada = styl aktivního okna; mění se jen
  podoba přepínače, aby lišta nerostla).
- Uprostřed Zpět / Znovu.
- Vpravo **Nastavení ▾** (projekt, informace o projektu, program: motiv, velikost písma, podklad) a
  **? ▾** (nápověda, lekce, ukázky, Ctrl+K hledání příkazů).
- Nábytek odchází z A: knihovna nábytku do palety C (nástroj Nábytek s rychlým výběrem jako u Stěny)
  a do F' (Knihovna). Štítek „styl: …“ a ozubené kolo odcházejí do hlavičky okna (E).

**B – lišta příkazů** podle koncepce, jen dotažená: 27 ikon → ~10 tlačítek ve 4 skupinách, varianty
pod ▾ (Otočit ▾ = otočit / otočit i referencí; Pole ▾ = pole / polární / mřížka; Upravit 2D ▾ = oříznout,
prodloužit, zaoblit, zkosit, rozdělit, odsadit, spojit). Volitelně
„ikony s popisky“ (Nastavení › program) – výchozí jen ikony. Na úzké obrazovce se poslední skupiny
schovají do „⋯“.

**C – paleta nástrojů: jedna komponenta pro celý program.**

- Jeden sloupec 34 px tlačítka / 40 px pruh (koncepce 8), skupiny **Modelovat / Dokumentovat / Kreslit 2D**
  oddělené čárou a s malým nadpisem při najetí; nástroj s variantami má trojúhelník v rohu.
- Při malé výšce se skupina, která se nevejde, sbalí do jedné ikony „⋯ Kreslit 2D“ s vyjížděcí nabídkou
  (žádné rolování, žádný druhý sloupec).
- Stejná komponenta v Editoru 2D, na výkrese, v razítku i v editoru skříně – mění se jen sada nástrojů
  (data z registru), ne vzhled. Palety uvnitř plátna (výkres, razítko) zmizí.

**D – info box = jediný panel vlastností.** Ukazuje nástroj, výběr, a když nic není vybráno, aktivní
pohled, výkres nebo razítko (dnešní pruh vlastností uvnitř okna se sem přesune). Občasné akce (Popisy,
Kontrola) jako řádek ikon nebo položky v sekci, ne široká tlačítka. Karta prvku po podržení myši se
odsune, aby nezakrývala vybraný prvek a uzly.

**E – okna:** jedna hlavička pro všechny druhy okna: záložka · pohled ▾ · styl ▾ · měřítko ▾ · nástroje
okna (u 3D otáčení, řez, materiály – do jednoho řádku, zbytek pod „⋯“). Editor 2D a editor skříně se
otevírají jako okno této kostry (záložka vedle půdorysu), ne jako samostatná obrazovka s vlastní lištou.

**F' – sekce vpravo: 10 → 6.** Obsah · Vrstvy · **Knihovna** (podzáložky Typy, Materiály, Povrchy, Šrafy,
2D, Nábytek) · Projekt (informace) · AI · Nápověda. Editor typů zůstává samostatné okno (rozhodnutí 11a),
otevírá se z Knihovny › Typy a z info boxu. Záložka Export se ukáže, až bude export hotový.

**G – spodní lišta:** beze změny principu; dostane jen jednotné rozměry a zkracování textů.

### 5.2 Jednotný vzhled – jeden soubor proměnných

`apps/web/src/styles/theme.css` se rozšíří tak, aby v něm bylo **všechno**, co určuje vzhled ovládání:

| Skupina | Proměnné (návrh) |
|---|---|
| Barvy | dnešních 73 + chybějící (stav chyba / varování / úspěch, pozadí nabídky, stín) – oba motivy |
| Výšky ovládacích prvků | `--h-sm` 26, `--h` 32, `--h-lg` 36 px (lišty), tlačítko palety 34 px |
| Ikony | `--icon` 20 (lišty), `--icon-lg` 24 (palety) – podle Rozhodl Code ve `STAV-rozhrani.md` |
| Mezery | `--gap-1…4` = 4 / 8 / 12 / 16 px |
| Písmo | `--fs-xs` 11, `--fs-sm` 12 (lišty), `--fs` 13 (panely), `--fs-lg` 15 (nadpis panelu), `--fs-xl` 17 (nadpis okna) |
| Zaoblení | stávající `--r-sm/--r/--r-lg`, nic jiného |
| Stíny | `--shadow-1` (nabídka), `--shadow-2` (okno) |

Velikost písma „Aa Malé / Střední / Velké“ pak mění jen tyto proměnné.

**Jednotné prvky (jedna komponenta, jedna třída):**

- **Tlačítka čtyř druhů:** hlavní (plné, jedno na okno – Hotovo, Použít), běžné (obrys), ikonové
  (bez rámečku, rámeček při najetí), nebezpečné (Smazat – obrys v barvě chyby). Textový odkaz jen pro
  přechod jinam („Upravit ve stylu…“), nikdy pro akci.
- **Nabídka:** řádek = ikona · text · zkratka vpravo · ›; oddělovače; Soubor, Nábytek, Nastavení ▾, ? ▾,
  Zobrazení ⋯ i nabídka na levý klik u vrstev vypadají stejně.
- **Okno (dialog) tří velikostí** se stejnou kostrou: hlavička (název, vpravo ×), obsah, patička
  (vlevo vedlejší akce, vpravo Zrušit + hlavní tlačítko). Malé (potvrzení, do 480 px), střední
  (Organizátor, razítko, do 900 px), velké (Nastavení zobrazení, Editor typů – seznam vlevo, obsah,
  vlastnosti vpravo).
- **Pole formuláře:** jedna výška, popisek vlevo s pevnou šířkou v info boxu a v oknech stejně.

**Hlídač (poučení = test):** `tools/css-tokeny.test.mjs` – mimo `theme.css` žádná pevná barva
(`#…`, `rgb(`), žádná velikost písma v px/rem/em, zaoblení jen tokeny; dnešní porušení v seznamu výjimek,
který smí jen ubývat. K tomu ESLint pravidlo proti `style={{…}}` s barvou nebo rozměrem písma v `ui/`.

### 5.3 Kam co patří

| Věc | Dnes | Cíl |
|---|---|---|
| Sady stylů | 5 segmentů v A | Sada ▾ v A |
| Štítek stylu, ozubené kolo | A | hlavička okna (styl ▾) |
| Nábytek (knihovna) | tlačítko v A | paleta C (nástroj Nábytek) + F' Knihovna |
| Ukázky, Lekce | A | ? ▾ |
| Motiv, velikost písma, podklad | 3 tlačítka v A | Nastavení ▾ › Program |
| Informace o projektu | F' | Nastavení ▾ › Projekt i F' Projekt (jeden obsah) |
| Materiály, Povrchy, Šrafy, Knihovna 2D | 4 sekce F' | F' Knihovna (podzáložky) |
| 2D úpravy (oříznout…) | 7 ikon v B, paleta Editoru 2D, paleta výkresu | B › Upravit 2D ▾ všude |
| Vlastnosti výkresu, razítka | pruh v okně | info box D |
| Palety výkresu, razítka, skříně, Editoru 2D | 4 vlastní | komponenta C se sadou nástrojů |
| Export (zašedlý) | Obsah, Organizátor | skrytý do hotové funkce |

## 6. Etapy

Každá etapa je funkce podle `docs/pracovni-postup.md` (akceptační list, ukázková scéna, nápověda,
kontrola rozdílu). Přesuny ovládání nemění příkazy ani `data-testid`, takže testy logiky a AI zůstanou;
mění se zlaté snímky UI (řádek `Snímky:` ve zprávě commitu). Současně čekají na schválení nejvýš dvě.

| Etapa | Obsah | Jak se schvaluje | Odhad |
|---|---|---|---|
| **R0** | proměnné v `theme.css` (5.2), hlídač `css-tokeny`, převod pevných barev a písma na proměnné **beze změny vzhledu** | bez přepínače (vzhled se nemění, hlídají zlaté snímky) | 0,5–1 den |
| **R1** | jednotná tlačítka, nabídky a kostra okna (dialogu) – Soubor, Nábytek, Vrstvy, výkres, razítko, Organizátor, Editor typů | náhled `nahledy/revize-r1` (mění výchozí vzhled všude, přepínač by ho neschoval) | 1,5 dne |
| **R2** | horní lišta A: Sada ▾, Nastavení ▾, ? ▾, styl do hlavičky okna; notebook 1366 px bez uříznutí | `?flags=rozhrani-lista` | 1 den |
| **R3** | paleta C jako jedna komponenta: 1 sloupec, skupiny, sbalení do „⋯“; použít v Editoru 2D, výkrese, razítku | `?flags=rozhrani-paleta` | 1,5 dne |
| **R4** | lišta příkazů B: skupiny a varianty pod ▾, sjednocené názvy (bod 3), „⋯“ na úzké obrazovce | `?flags=rozhrani-prikazy` | 1 den |
| **R5** | info box pro pohled, výkres a razítko; karta prvku mimo výběr; Popisy a Kontrola jako sekce | `?flags=rozhrani-infobox` | 1 den |
| **R6** | F' 10 → 6 sekcí, Knihovna s podzáložkami, Export skrytý | `?flags=rozhrani-sekce` | 1 den |
| **R7** | editor skříně a Editor 2D do kostry okna E (záložka, hlavička, paleta C) – **až po sloučení A3d** | `?flags=rozhrani-editory` | 1 den |
| **R8** | úklid: bubliny, uříznuté texty, odstranění starých cest a přepínačů po schválení | drobnosti | 0,5 dne |

Pořadí R0 → R1 → R2 → R3 → R4 → R5 → R6 → R7 → R8. R0 a R1 dávají největší rozdíl „na pohled“, R2 a R3
řeší notebook. R2–R6 se dotýkají různých souborů, takže dvě mohou běžet souběžně (např. R2 + R3), ne víc.
Celkem ~8–9 dní práce.

## 7. Co zůstane beze změny

- Rozložení A–G, motivy, výchozí světlý motiv, princip Arditu (koncepce části 0–2, 11).
- Ikony: vlastní sada 24 × 24, tah 1,5, galerie `#ikony` (koncepce 6, 6a) – mění se jen rozměr tlačítek.
- Kresba na plátně (grafika, pera, šrafy, styly pohledů) – revize je o ovládání, ne o výkresu.
- Registr příkazů, Ctrl+K, klávesové zkratky a F-klávesy, AI ovládání (základy 6, 15).
- Obsah (strom Projekt / Pohledy / Výkresy), spodní lišta G, okno Nastavení zobrazení – obsah tabulky.
- Editor typů jako samostatné okno (rozhodnutí 11a), Instance / Typ v info boxu.
- Levý klik otevírá volby, pravé tlačítko je jen zkratka.
- `data-testid` všech ovládacích prvků (e2e testy na nich stojí).

## 8. Rozhodl Code (k potvrzení se schválením návrhu)

1. Sady jako jeden rozbalovací seznam „Sada ▾“ místo segmentů – rozhodnutí 11.3 se nemění, jen podoba.
2. Nábytek z horní lišty do palety C a do F' Knihovna.
3. Výkres a razítko bez vlastní palety a pruhu vlastností uvnitř okna; vlastnosti v info boxu.
4. F' sloučit na 6 sekcí s Knihovnou; Editor typů zůstává oknem.
5. Paleta jeden sloupec se sbalováním skupin místo druhého sloupce (vrací koncepci 8).
6. Popisky v liště B volitelné v nastavení, výchozí jen ikony.
7. Rozměry, písmo a zaoblení jen z proměnných v `theme.css`, hlídané testem.

Po schválení se body zapíšou do `docs/STAV-rozhrani.md` a koncepce se upraví na pokyn uživatele.

## 9. Snímky z Arditu k porovnání

Než začne etapa, uživatel pošle z Arditu snímek té části (paměť „Rozhraní podle Arditu“):

| Pro etapu | Snímek |
|---|---|
| R1 | jedna nabídka (např. Soubor) a jedno okno nastavení se spodními tlačítky |
| R2 | celá horní lišta (široké i úzké okno, je-li to možné) |
| R3 | paleta nástrojů celá, a co se stane při malé výšce okna |
| R4 | lišta příkazů s rozbalenou variantou (šipka ▾) |
| R5 | info box, když nic není vybráno (nastavení pohledu / výkresu) |
| R6 | pravý panel a jeho lišta sekcí; knihovna (typy, materiály) |

## 10. Otázka

**Chceš revizi vidět po etapách (první změna za ~1 den, schvaluješ R1, R2… postupně za přepínači),
nebo najednou jako jeden náhled celého nového rozhraní (~8 dní, pak schválíš vše naráz)?**
Doporučuji po etapách: chyby se najdou dřív a mezitím může běžet jiná práce.
