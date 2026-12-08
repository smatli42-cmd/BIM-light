# Návrh – ovládání spárořezu a povrchů v okně výkresu obkladu

Stav: **schváleno uživatelem 2026-12-08** s úpravou (levý info box místnosti zůstává celý, viz část 6);
etapy VO1 a VO2 se dělají. Navazuje na `STAV-povrchy.md` (výkres obkladu, úpravy
v pohledu, připomínky 2026-12-07, dělení ploch D1), `navrh-deleni-ploch.md` a `koncepce-rozhrani.md`.

Připomínka uživatele 2026-12-08: „Co bych změnil u nastavování spárořezu je ovládání. V levém sloupci
vlastnosti místnosti je naprosto nepraktické, nevejde se do tohoto sloupce, některé prvky jsou schované a špatně
se s ním pracuje. Předělej celé ovládání do okna výkresu obkladu a udělej ho přehledné s jasným označením, jaký
nástroj se zrovna používá, protože vůbec nevím, co je aktivované, a například pořád dělím plochy a přitom chci
jenom vybrat čáru dělení a posunout ji.“

## 1. Co je dnes kde (soupis 2026-12-08, po D1)

### Levý sloupec – info box místnosti › Povrchy (jeden dlouhý svislý seznam)

| Pořadí | Část | Co umí | Problém |
|---|---|---|---|
| 1 | Upozornění | chybějící omítka, úzké řezy | – |
| 2 | Podlaha | typ | – |
| 3 | Zóny místnosti | tabulka typ + horní hrana, přidat / odebrat | široká tabulka, select typu se ořízne |
| 4 | Vlastní zóny stěny | počet stěn, Sjednotit | – |
| 5 | Vybraná stěna | jen když je vybraný líc; zaškrtnout „Vlastní zóny“ → druhá tabulka zón | objeví se / zmizí podle kliku jinde; druhá tabulka pod první |
| 6 | Vybraná zóna | typ, horní hrana, Vodorovně, Sloučit s horní, Díly Svisle / 2 × 2 | jen po kliku do pásu ve výkresu; daleko od výkresu |
| 7 | Vybraný díl | typ, m², Svisle / Vodorovně / n × m, Sloučit, Zrušit dělení | dtto; řada tlačítek se do sloupce nevejde a zalomí se |
| 8 | Strop | typ | uprostřed mezi stěnami a spárořezem |
| 9 | Typy úprav… | otevře okno typů | – |
| 10 | Výměry | m² podle typu | – |
| 11 | Spárořez | posun počátku X / Y podlahy a vybrané stěny, „Posunout počátek“, počty dlaždic, spáry přes roh | posun počátku je až dole, je nutné rolovat; X / Y bez jednotky a bez vazby na výkres |
| 12 | Výkres obkladu | otevřít / vytvořit výkres místnosti nebo stěny | – |

Při otevřeném výkresu obkladu jde tedy myš sem a tam: klik ve výkresu → odrolovat levý sloupec → najít řádek.

### Okno výkresu obkladu – dolní lišta (`ZonePalette`)

`Posunout počátek · Dělit (+ Svisle/Vodorovně) · Plocha · Úpravy: Místnost | Stěna · ☐ Přichytit ·
[štětce typů…]`. Problémy:

1. **Nástroje a štětce jsou stejná tlačítka** v jedné řadě; zapnutý nástroj se pozná jen podle slabého
   podbarvení. Štětec je taky „zapnutý stav“ a kombinuje se s nástrojem (Plocha bere typ ze štětce).
2. **Dělit zůstává zapnuté** po každém kliku (D1, Rozhodl Code: jako Revit Split Face) – klik na čáru, kterou
   chci posunout, ji místo výběru rozdělí znovu. Přesně to uživatel popisuje.
3. **Není žádný „Výběr“**: výběr je to, co platí, když nic jiného nesvítí; není vidět, že jsem v něm.
4. **Dělicí čára nejde vybrat** (D1: jen tažení, Delete až v D2), nemá kótu ani vlastnosti.
5. Stav nástroje je jen ve stavovém řádku dole (nápověda), ne u kurzoru ani v okně.
6. Pasivní okno lištu nemá; v úzkém okně se lišta zalomí do dvou až tří řad přes výkres.

## 2. Jak to dělají jinde (praxe; z dokumentace výrobců a běžného používání, ne z nového průzkumu webu)

- **Revit:** výchozí stav je vždy **Modify** (šipka). Nástroj (Split Face, Paint, Align) se zvýrazní na pásu
  karet a kurzor změní tvar; **Esc jednou** ukončí rozpracovanou akci, **Esc podruhé** vrátí do Modify. Po
  výběru prvku se objeví **kontextová karta** (Modify | Walls…) s příkazy pro výběr a **dočasné kóty** – číslo
  na kótě se dá přepsat a prvek se posune. Výběr čáry dělení (Split Face) je běžný výběr: hrana se zvýrazní,
  jde táhnout a přes kótu zadat přesně.
- **Archicad:** **šipka (Arrow)** nahoře v paletě nástrojů; aktivní nástroj je v paletě zamáčknutý a jeho
  nastavení je v **Info boxu** (lišta nad výkresem), který se mění podle nástroje / výběru. Po nakreslení
  prvku nástroj zůstává (kreslí se dál), ale **Esc / mezerník + klik** přepne na šipku; Shift dočasně vybírá.
- **Ardit** (`koncepce-rozhrani.md`): paleta nástrojů svisle vlevo, nahoře Výběr (Esc), jen ikony, aktivní
  zvýrazněný; info box ukazuje nastavení nástroje bez výběru a vlastnosti výběru s výběrem; nahoře název
  nástroje / prvku a stav („nic nevybráno“, „3 stěny“).
- **Obkladačské programy** (pohledové editory obkladů; konkrétní programy v této session neověřeny): okno pohledu na stěnu
  má vlastní **panel nástrojů** (výběr, rozdělit, položit dlaždici, posunout počátek) a **panel vlastností
  vybrané plochy** vedle výkresu; po dokončení operace návrat do výběru.

Společné: **výchozí je Výběr**, aktivní nástroj je **jasně vidět** (zamáčknutá ikona + kurzor + nápis), **Esc**
vždy vrací k Výběru, vlastnosti vybraného jsou **u výkresu**, ne v jiném panelu.

## 3. Návrh – jak to bude fungovat

### 3.1 Rozložení okna výkresu obkladu

```
┌─ okno: [záložky] Výkres obkladu · Koupelna – rozvinutý pohled ▾   styl ▾  podrobnost ▾  1:25 ▾ ──────────┐
│ ┌──┐ ┌──────────────────────────────────────────────────────────┐ ┌─ Vlastnosti ──────────────────┐ │
│ │⬉ │ │                                                          │ │ Díl p1 · Stěna B (líc vnitřní)│ │
│ │──│ │                                                          │ │ Typ  [Obklad 300×600     ▾]   │ │
│ │✂ │ │                 výkres obkladu                           │ │ 4,20 m² · tvar L              │ │
│ │▭ │ │                                                          │ │ ─ Rozdělit ─────────────────  │ │
│ │⌖ │ │        ┌───────┬──────┐                                  │ │ [Svisle] [Vodorovně] [2]×[2]  │ │
│ │🖌│ │        │  p1   │  p4  │  ← vybraný díl modře             │ │ [Sloučit] [Zrušit dělení]     │ │
│ │──│ │        │   ┌───┘      │                                  │ │ ─ Spárořez ─────────────────  │ │
│ │🔒│ │        └───┴──────────┘                                  │ │ Počátek X [ 120] Y [  0] mm   │ │
│ └──┘ │                                                          │ │ od: roh vlevo dole  [Posunout]│ │
│      │  ┌──────────────────────────────────────────────┐        │ │ ─ Zóny stěny B ──────────────  │ │
│      │  │ ✂ Dělit (svisle) – klik do dílu · Esc = Výběr │ ← štítek│ │ 1 Obklad 300×600 do 1 500     │ │
│      │  └──────────────────────────────────────────────┘        │ │ 2 Malba bílá     do stropu    │ │
│      └──────────────────────────────────────────────────────────┘ │ ☐ vlastní zóny této stěny     │ │
│                                                                   └───────────────────────────────┘ │
│ Stav: Aktivní nástroj: Dělit (svisle) · mezerník = směr · Shift = přes plochu · Esc = Výběr           │
└───────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

- **Vlevo ve výkresu: svislý panel nástrojů** (ikony 32 px, bublina = název + klávesa), jako paleta Arditu:
  | Ikona | Nástroj | Klávesa | Co dělá klik / tah |
  |---|---|---|---|
  | ⬉ | **Výběr** (výchozí) | Esc / V | klik = díl, pás zóny, dělicí čára, hranice zóny, křížek počátku; Shift = přidat; tah prvku = posun |
  | ✂ | **Dělit** | X | klik = čára přes díl (mezerník = směr, Shift = přes plochu) |
  | ▭ | **Plocha** | R | tah = obdélníkový díl |
  | ⌖ | **Počátek spárořezu** | O | klik = nový počátek dílu / zóny pod kurzorem |
  | 🖌 | **Štětec** | B | klik = typ do dílu / pásu (typ se vybere v panelu Vlastnosti › Štětec) |
  | 🔒 | Zamknout nástroj | L | nástroj zůstane i po akci (jinak po akci zpět Výběr) |
- **Vpravo: panel Vlastnosti okna** (šířka 26–30 rem, posuvná hrana, sbalitelný ⟩). Obsah podle výběru – nic
  schovaného, sekce pod sebou s nadpisem, každá vždy na stejném místě:
  - **Nic nevybráno:** místnost (podlaha, strop, zóny místnosti, výměry), tlačítko Typy úprav…
  - **Pás zóny / stěna:** zóny této stěny (typ, horní hrana, Vodorovně, Sloučit s horní, „vlastní zóny“),
    díly Svisle / 2 × 2, spárořez zóny (počátek X / Y, Posunout, zarovnání), úzké řezy.
  - **Díl (jeden nebo víc):** typ, m², tvar, Rozdělit Svisle / Vodorovně / n × m, Sloučit, Zrušit dělení,
    spárořez dílu (počátek, křížek).
  - **Dělicí čára:** směr, poloha **d od** (začátek / konec líce, podlaha / strop) – číslo, přepínač vazby,
    Smazat čáru (sousední díly se sloučí).
  - **Hranice zóny:** výška, přichytit k řadě (jako dnes tah).
  - **Štětec zapnutý:** paleta typů (dnes dole v liště) se přesune sem.
- **Štítek aktivního nástroje** v levém dolním rohu výkresu (barva zvýraznění, ikona, název, směr, „Esc =
  Výběr“), u Výběru se nezobrazuje. Kurzor podle nástroje (šipka, nůžky / zaměřovač, štětec, počátek).
- **Dolní lišta okna** zůstane jen pro nastavení zobrazení: Rozsah úprav (Místnost / Stěna), Přichytit,
  Úzké řezy – jedna krátká řada, nezalamuje se.

### 3.2 Výběr a posun dělicí čáry (to, co dnes nejde)

- Ve **Výběru** najetí na dělicí čáru ji zvýrazní (silnější, kurzor ↔ / ↕), klik ji **vybere**: čára modře,
  na obou stranách **dočasné kóty** ke krajům dílu (jako Revit). Klik na číslo kóty = zadat vzdálenost;
  tah čáry = posun s přichycením; **Delete** = smazat čáru (`covering.removeDivider`, větší díl vyhraje).
- Stejně hranice zóny (výška) a křížek počátku: vybrat, kóta, tah, číslo.
- Díl se vybírá klikem dovnitř; když je kurzor do 5 px od čáry, má přednost čára (jako dnes tah).

### 3.3 Levý info box místnosti (upraveno podle odpovědi uživatele 2026-12-08)

Panel vlastností místnosti **zůstává vlevo se všemi vlastnostmi místnosti** (podlaha, strop, zóny místnosti,
výměry, upozornění, typy úprav, spárořez podlahy pro půdorys). **Veškeré ovládání spárořezu a maleb / obkladů
stěn** – vlastní zóny stěny, vybraná zóna, díly a dělení, počátky stěn, štětec, nástroje – je v okně výkresu
obkladu (panel nástrojů + panel výběru). V levém boxu u vybrané stěny zůstane jen odkaz „Upravit ve výkresu
obkladu“, který výkres otevře (nebo vytvoří).

### 3.4 Příprava na další obsah okna (jen připravit, nedělat)

Uživatel plánuje v okně výkresu obkladu i **zařizovací předměty s popisky s odkazem** (číslované kroužky
s odkazovou čarou) a **kótování** (svislé kóty výšek). Proto: nástroje okna jsou **seznam dat** (id, ikona,
klávesa, název, nápověda, skupina) a panel výběru je **seznam sekcí** (kdy se ukáže, nadpis, obsah) – nový
nástroj nebo sekce = nová položka seznamu, bez zásahu do rozložení. Skupiny nástrojů: Výběr · Povrchy (Dělit,
Plocha, Počátek, Štětec) · později Předměty, Popisky, Kóty.

## 4. Rozhodl Code (k potvrzení)

1. **Výchozí nástroj okna je Výběr**; po jedné akci (dělení, obdélník, počátek) se nástroj **vrátí na Výběr**
   (Revit Modify). Výjimka: zamčený nástroj (🔒 / L, nebo dvojklik na ikonu) zůstane, dokud Esc. Mění D1
   Rozhodl Code (Dělit zůstával zapnutý). Štětec zůstává zapnutý vždy (jako kapátko / Paint), Esc ho vypne.
2. Paleta nástrojů je **v okně výkresu** (ne v globální paletě aplikace), protože nástroje platí jen tam;
   klávesy mají v tabulce kláves kontext „Výkres obkladu“ (test kolizí), V / X / R / O / B / L.
3. **Upraveno podle uživatele 2026-12-08:** levý info box zůstává se všemi vlastnostmi místnosti (podlaha,
   strop, zóny místnosti, výměry, spárořez podlahy). Ovládání stěn – vlastní zóny stěny, vybraná zóna, díly,
   počátky stěn, štětec, úzké řezy a spáry přes roh – je jen v okně výkresu (panel výběru); u vybrané stěny
   v levém boxu odkaz „Upravit ve výkresu obkladu“. Zóny místnosti jdou upravit na obou místech (stejný
   příkaz) – v okně je sekce „Místnost“, když není nic vybráno.
4. Panel Vlastnosti v okně používá stejné komponenty jako dnes (TypeSelect, ZoneEditor, NumberInput), jen
   jinde a v sekcích; žádná logika v UI (příkazy z registru jako dnes, AI beze změny).
5. Pasivní okno (dvě okna vedle sebe) ukazuje jen štítek a výkres; nástroje a Vlastnosti má aktivní okno.
6. Výběr dělicí čáry, kóty a Delete se přesunou z etapy D2 sem (bez šikmých čar, ty zůstanou v D2).
7. Kóta polohy čáry měří od vazby čáry (od začátku / konce líce, od podlahy / stropu), druhá kóta ke druhému
   okraji dílu jen pro informaci; zadané číslo zapíše `covering.moveDivider` (d, from).
8. Nová e2e: Esc vždy vrátí Výběr; po Dělit klik na čáru čáru vybere (ne rozdělí); štítek nástroje viditelný.

## 5. Etapy (VO = výkres obkladu – ovládání; O1–O3 patří návrhu nastavení zobrazení)

- **VO1 – nástroje a Výběr:** panel nástrojů v okně, štítek aktivního nástroje, návrat k Výběru, zámek, výběr
  dělicí čáry a hranice zóny s kótou a číslem, Delete čáry; klávesy; nápověda.
- **VO2 – panel výběru v okně:** sekce podle výběru (místnost, stěna / zóna, díl, čára, štětec), přesun
  spárořezu a počátku sem; levý info box jen souhrn + „Upravit povrchy ve výkresu obkladu“.

## 6. Otázka pro uživatele – zodpovězeno

Má panel **Vlastnosti** být **vpravo v okně výkresu** (vždy vidět vedle výkresu, okno se o něj zúží), nebo
**plovoucí panel nad výkresem**, který jde posunout a sbalit (výkres zůstane celý)? Navrhuji vpravo v okně.

**Odpověď uživatele 2026-12-08:** „Panel vlastnosti místnosti zůstane, kde je vlevo od výkresového prostoru, se
všemi vlastnostmi, ale veškeré ovládání, které souvisí se spárořezy a malbami, bude v hlavním okně. Časem ještě
přibudou další funkčnosti: v tomto okně se budou zobrazovat zařizovací předměty a jejich popisky a půjde zde
také kótovat.“ (Přiložený obrázek budoucí podoby – rozvinutý pohled WC s předměty, odkazy a kótami – není
v repu.) Umístění panelu výběru v okně rozhodl Code: **vpravo v okně** (sbalitelný).

## 7. Otevřené (až po VO1 / VO2)

- Zařizovací předměty v rozvinutém pohledu (v programu zatím nejsou), popisky s odkazem (číslovaný kroužek
  a odkazová čára), kótování přímo ve výkresu obkladu – nové skupiny nástrojů a sekce panelu výběru (3.4).
