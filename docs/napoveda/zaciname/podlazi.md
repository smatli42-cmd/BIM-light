---
id: podlazi
nazev: Podlaží
oddil: Začínáme
poradi: 20
skupiny: [Projekt]
---
**Podlaží** je vodorovná vrstva budovy (1.PP, 1.NP, 2.NP, Podkroví). Má **úroveň** (výšku podlahy nad
±0,000) a **konstrukční výšku** – výšku do dalšího podlaží. Každý prvek patří jednomu podlaží a jeho výšky
se počítají od úrovně podlaží: když podlaží posuneš, prvky jdou s ním. Stěna může mít vršek vázaný na
podlaží nad sebou („k 2.NP“), pak se po změně výšky podlaží sama prodlouží nebo zkrátí. Podlaží jsou
naskládaná na sobě jako v Archicadu: změna výšky jednoho posune všechna nad ním. U podzemního podlaží zůstane
±0,000 na místě a posune se jeho podlaha i podlaží pod ním.

## Nastavení podlaží

Okno **Nastavení podlaží** (vzor Archicad *Nastavení podlaží*, Revit *Levels*) otevřeš třemi cestami:

- **Nastavení ▾ › Podlaží…** v horní liště,
- ikona ⚙ u nadpisu **Podlaží** v panelu Obsah ▸ Projekt,
- **⋯** u podlaží v Obsahu ▸ *Nastavení podlaží…* (okno se otevře s tímto podlažím vybraným).

Tabulka ukazuje všechna podlaží odshora: **číslo** (nadzemní 1, 2…, podzemní −1, −2…), **název**,
**úroveň** v mm, **výšku** do dalšího podlaží v mm a **Bpv** – nadmořskou výšku úrovně v metrech (z polohy
projektu, ±0,000 v Bpv). Název, úroveň a výšku přepíšeš přímo v řádku a potvrdíš Enterem. Klik vybere řádek,
dvojklik podlaží otevře. Tlačítka pod tabulkou:

- **Vložit nad** – nové podlaží nad vybraným (stejné výšky); podlaží nad ním se posunou nahoru.
- **Vložit pod** – nové podlaží pod vybraným. Pod podlažím na ±0,000 (a pod podzemním) budova roste
  **dolů**: vznikne 1.PP, 2.PP a nic nad ním se nehne. Pod nadzemním podlažím se vybrané zvedne.
- **Duplikovat** – kopie podlaží **i s prvky** (stěny s okny a dveřmi, desky, střechy, trámy, schodiště,
  zábradlí, místnosti, elektro, kóty, výškové kóty a 2D kresba) se vloží nad vybrané. Skupiny se zkopírují
  jako samostatné prvky; značky řezů a popisky stěn se nekopírují. Ukázka: [registr druhů](ukazka:registr-druhu).
- **Smazat** – smaže prázdné podlaží; podlaží nad ním sjedou o jeho výšku dolů (pod ±0,000 vyjedou nahoru).
  Leží-li na podlaží prvky, nebo k němu vedou vršky stěn z podlaží pod ním, smazání se odmítne a hláška
  řekne kolik.

Každá změna je jeden příkaz, `Ctrl+Z` ji vrátí.

## Čísla a názvy

Podlaží s názvem ve tvaru **1.NP / 2.NP / 1.PP** se po vložení, smazání nebo posunu přes ±0,000 samo
**přečísluje**. Podzemní je podlaží, jehož střed leží pod ±0,000. Ručně pojmenované podlaží
(*Podkroví*, *Přízemí*) si název nechá. Přejmenovat jde i **dvojklikem** na podlaží v Obsahu. S podlažím
se přejmenuje i jeho pracovní okno.

## Vložení ze schránky na jiné podlaží

**Ctrl+C** zkopíruje výběr, **Ctrl+V** ho vloží do podlaží, které máš právě otevřené – i když jsi mezitím
přepnul na jiné (vzor Revit *Vložit zarovnaně na podlaží*, Archicad vložení do jiného podlaží). Platí to pro
všechny druhy prvků stejně: stěny s okny, desky, střechy, trámy, schodiště se zábradlím, místnosti, elektro,
kóty spolu s kótovanými prvky, 2D kresbu i celé skupiny (nová instance na cílovém podlaží).

- **Výšky** zůstanou vůči podlaží stejné: stěna od podlahy 1.NP bude ve 2.NP stát od podlahy 2.NP.
  Vršek navázaný na desku, kterou nekopíruješ, nebo na podlaží, které nad cílem není, se změní na pevnou výšku.
- **Místo** určíš kliknutím; u středu originálu se kurzor chytí s popiskem **místo originálu** a klik vloží
  kopii přesně nad něj.
- Kopie stěn se napojí na volné konce stěn cílového podlaží, místnost dostane číslo podle podlaží (2.01).
- **Prvek na hostiteli jde jen s ním:** okno a dveře se stěnou, otvor v desce s deskou, elektro prvek na
  stěně se stěnou, zábradlí se schodištěm nebo deskou. Samotný se na jiné podlaží nevloží – program to
  ohlásí a nevloží nic (žádná půlka výběru).
- Trám položený na zdi nebo pod střechou je po vložení volný trám na stejném místě (jako u Duplikovat podlaží).
- Vložení je **jeden krok**, `Ctrl+Z` ho vrátí celé. AI dělá totéž příkazem `selection.copy` s `storeyId`.

Vyzkoušej to na scéně [Vložení na jiné podlaží](ukazka:schranka-podlazi).

## Úrovně v řezu a pohledu

V řezu a pohledu je každé podlaží **modrá** čárkovaná čára přes celou kresbu (vzor Revit *Levels*). Na obou
koncích má šipku s odkazovou čarou a nad ní název a výšku („2.NP / +3,000“). Je to **pomocná značka jen na
obrazovce** – na výkres, do PDF ani do tisku nejde. Výšku, kterou chceš mít na výkrese, si okótuj výškovou
kótou.

- **Šipku na konci** táhni do strany: konec čáry jde s ní, každý konec zvlášť a jen v tomto pohledu.
- **Název** táhni nahoru / dolů: posune úroveň podlaží po 10 mm. Podlaží nad ním se posunou s ním, podlaží
  pod ním změní výšku.
- **Klik na výšku** ji dá přepsat v mm nad ±0,000, **dvojklik na název** podlaží přejmenuje.
- Vypnutá položka grafiky *Úrovně podlaží v řezu* značky skryje. AI dělá totéž příkazy `storey.update`
  a `section.setStoreyLevelExtent`, úrovně čte dotazem `section.storeyLevels`.

Vyzkoušej to na scéně [Úrovně podlaží v pohledech a řezech](ukazka:urovne).

## Trasování

**Trasování** ukáže pod aktivním podlažím jiné podlaží **šedě** jako podklad (vzor Archicad *Trasování
a odkaz*, Revit *Underlay*). Hodí se, když kreslíš patro podle přízemí nebo přízemí podle sklepa.

- Zapneš ho ikonou **Trasování** ve spodní liště nebo klávesou **Shift+F2**.
- Nabídka vedle ikony („Níž · 1.PP“) volí **odkaz**: *Níž (auto)* – podlaží pod aktivním, *Výš (auto)*,
  nebo konkrétní podlaží. Auto odkaz jde s tebou, když přepneš podlaží.
- **Intenzita** mění odstín šedi (slabá = světlá). Čáry a texty odkazu jsou jednou šedou, výplně řezu
  a šrafy plnou světlejší šedou, kóty odkazu se nekreslí.
- **Kreslit odkaz** nad / pod aktivním: šedý podklad přes vlastní kresbu, nebo pod ní (výchozí).
- **Přichytávání k prvkům odkazu** (výchozí zapnuto): kurzor se chytá rohů, konců, líců, os a středů
  stěn odkazu, rohů a hran desek, střech, otvorů a trámů – stejně jako u vlastních prvků. Popisek
  u kurzoru končí **„· odkaz“**. Vlastní prvek ve stejném bodě má přednost.
- **⇄ Prohodit odkaz s aktivním** přepne podlaží: z odkazu se stane aktivní a naopak.

Prvky odkazu **nejdou vybrat ani upravit** a nová stěna se k nim **nenapojí** – bod se jen převezme do
roviny aktivního podlaží. Zapnuté trasování a jeho volby si okno **pamatuje** i po obnovení stránky.
AI zjistí odkaz dotazem `trace.reference` a přichytí bod i k odkazu dotazem `plan.snapPoint`.

**Typický postup:** otevři 1.NP, zapni trasování (odkaz Níž = 1.PP), nástrojem Stěna klikni na roh
šedé stěny sklepa a pokračuj po rozích odkazu. Vyzkoušej to na scéně [Trasování](ukazka:trasovani).

## Typický postup

1. Nastav polohu projektu (±0,000 v Bpv), aby sloupec Bpv ukazoval nadmořské výšky.
2. V Nastavení podlaží vyber 1.NP a **Vložit nad** tolikrát, kolik má dům nadzemních podlaží; výšky přepiš.
3. Pro sklep vyber 1.NP a **Vložit pod** – vznikne 1.PP.
4. Opakující se podlaží nakresli jednou a **Duplikuj**.

Vyzkoušej to na scéně [Správa podlaží](ukazka:podlazi) nebo v [ukázkovém domě](ukazka:dum).

## Příkazy

<!-- generuje: prikazy Projekt -->
