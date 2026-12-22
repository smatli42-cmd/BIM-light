# BIM-light – Maketa: ruční editor šablon nábytku (PS6, PS7)

**Stav: návrh ke schválení (2026-12-22).** Maketa:
[artifact](https://claude.ai/artifact/2jB2ttG4otHdFKmGo6URRQ) – plátno s 26 obrázky: tři varianty celého okna
(A, B, C), kreslení obrysu v Editoru 2D a dva listy společných dílů. Uživatel vybere variantu; kód se pak dělá
přesně podle ní.

Zadání editoru je v `navrh-p2b-sablony.md` (kap. 7, etapy PS6 a PS7), díly rozhraní v `prirucka-vzhledu.md`.
Příklad v maketě je stolek z kap. 4.3 (šířka 1200, hloubka 600, výška 420, deska 40, noha 50, police ano / ne).
Rozměry okna jsou změřené z hotového editoru skříně při 1366 × 768 (1 rem = 12 px).

## 1. Varianty

| | Rozvržení | Pro | Proti |
|---|---|---|---|
| **A – panel se sekcemi** | paleta 92 px, informační box 281 px se sekcemi (Míry, Díly, Materiály, Vztahy a kontroly, Předmět), velká kresba, sloupec tří malých pohledů 158 px | stejné jako schválený editor skříně; kresba má na 1366 px 787 px; žádný nový druh panelu | míry nejsou vidět, když je otevřený díl (jsou o klik zpět a v kótách kresby) |
| **B – strom vpravo** | jako A, navíc vpravo panel Obsah šablony 264 px (strom: míry s hodnotami, vztahy, kontroly, díly, materiály; druhá záložka Zkouška rozsahů); informační box ukazuje jen vybranou věc | míry a díly pořád na očích; výběr ve stromu i v kresbě | kresbě zbude 523 px; dva panely najednou |
| **C – tabulka dole** | bez informačního boxu; pod kresbou tabulka 270 px se záložkami Díly, Míry, Vztahy a kontroly, Materiály, Předmět, Zkouška rozsahů; díl = řádek, buňka = pole míry | všechny vzorce vidět najednou | kresbě zbude 272 px výšky; obrys, přechod a další složitější tvary se do řádku nevejdou |

**Doporučení: A.** Chová se stejně jako schválený editor skříně, na 1366 px nechává kresbě nejvíc místa a
nepřidává nový druh panelu. Strom z varianty B jde později doplnit jako panel Obsah beze změny A; tabulka C je
rychlá pro toho, kdo myslí v Excelu, ale na notebooku bere kresbě výšku a složitější tvary se do řádku nevejdou.

## 2. Obrázky na plátně

Každá varianta má stejnou sadu stavů (písmeno = varianta):

| Obrázek | Stav | Velikost, motiv |
|---|---|---|
| 1 | vybraný díl Noha: tvar, materiál, poloha a rozměr | 1366, světlý |
| 2 | otevřená nabídka na levý klik (A: Umístit svisle, B: nabídka pole Hloubka, C: nabídka buňky, otevírá se nahoru) | 1366, světlý |
| 3 | seznam měr (rozsah, krok, výchozí) a kóta šířky, která se právě přepisuje | 1366, světlý |
| 4 | Zkouška rozsahů s nálezem (výška 300) | 1366, tmavý |
| 5 | nová šablona (prázdný stav) | 1366, světlý |
| 6 | chyba ve vzorci šířky Police | 1366, tmavý |
| 7 | díl Police, zkouší se šířka 1400 | 1920, tmavý |
| A8 | seznam dílů a nabídka Přidat díl, velký pohled 3D | 1920, světlý |
| E1, E2 | Editor 2D: obrys dílu Deska | 1366 světlý, 1920 tmavý |
| S1 | list Pole míry a rychlé volby | – |
| R1 | list Rezerva: rotace, přechod, prohlubeň | – |

Klikací jsou: kóta s názvem míry (→ 3), tlačítko Zkouška rozsahů (→ 4), ▾ v poli a Umístit ▾ (→ 2), řádek dílu,
Přidat díl, Opravit u chyby, Vrátit výchozí. Klik přepne na sousední obrázek téže varianty.

## 3. Společné všem variantám (rozhodla maketa – k potvrzení)

1. **Editor je záložka okna programu** („Šablona ST Stolek“) jako editor skříně: nástroje v paletě vlevo, hlava
   3,5 rem s názvem velkého pohledu vlevo a vpravo **Zkouška rozsahů** (stav: ✓ / „1 nález“ / zašedlé) a
   **Další ▾**. Tlačítko Hotovo není, každá úprava je příkaz se Zpět.
2. **Paleta:** Výběr; Díly (Kvádr, Zaoblený kvádr, Válec, Vytažený obrys, Profil po dráze, Výřez); Míry (Kóta
   míry, Kontrola); Upravit (Zrcadlit, Opakovat, Kopie, Smazat).
3. **Pole míry** je jeden díl rozhraní pro každou polohu a rozměr: číslo, míra (štítek s názvem) nebo vzorec
   (štítky + výsledek „= 380“). Vzorec je vidět tak, jak je v datech. Tlačítko ▾ v poli otevírá na levý klik
   nabídku: Číslo, Míra ›, Vzorec, rychlé volby („Stejná jako šířka dílu“, „Přes celou hloubku kusu“, „Stejná
   jako jiný díl ›“) a „Nová míra z této hodnoty…“. Při psaní vzorce pole nabízí míry; klik na kótu míry
   v kresbě ji do vzorce vloží.
4. **Umístit ▾** u každé osy (levý klik): K levému kraji, Na střed, K pravému kraji, Přes celou šířku, Stejný
   okraj z obou stran, Hned za díl ›; svisle Postavit na podlahu, Protáhnout dolů k podlaze, Protáhnout nahoru až
   pod díl ›, Položit na díl ›, Na střed výšky. Volba jen zapíše vzorec do polí, dál ho jde přepsat. Stolek
   z kap. 4.3 tak jde postavit bez psaní vzorců kromě šířky a hloubky police.
5. **Názvy polí dílu:** Od levého kraje / Šířka, Od zadní hrany / Hloubka, Od podlahy / Výška (popis nad polem,
   pole přes celou šířku). Další sekce dílu: Opakování a zrcadlení (počet, krok, zrcadlit Ne / Do šířky / Do
   hloubky), Kdy se kreslí (Vždy / Jen když… + podmínka, zobrazení v půdorysu).
6. **Kresba:** velký pohled a tři malé (Půdorys, Zepředu, Z boku, 3D; klik na malý ho prohodí s velkým). Kóty
   měr jsou modré s názvem a hodnotou („šířka 1200“), dopočítané kurzivou, ostatní šedé bez názvu. **Klik na kótu
   míry ji přepíše na zkoušenou hodnotu** (nápověda „600–2000 · krok 10 · Enter potvrdí“); výchozí hodnota
   šablony se tím nemění, v hlavě je „Zkouším šířka 1400“ a **Vrátit výchozí**. Výchozí, rozsah a krok se mění
   v seznamu měr.
7. **Zkouška rozsahů:** tabulka míra × nejmenší / výchozí / největší a řádek Vše naráz; prošlé zeleně, nález
   červeně. Klik na nález ukáže ten případ v kresbě (vadný díl čárkovaně barvou chyby, červená kóta s tím, co
   nevyšlo). Karta nálezu říká čí kontrola neplatí a nabízí opravu („Nejmenší výška 310“, „Upravit kontrolu“).
8. **Nová šablona** začíná se třemi mírami Šířka 600, Hloubka 400, Výška 400, které kresba ukazuje čárkovaným
   kvádrem; jedna šedá věta a tlačítko Přidat díl ▾. Zkouška rozsahů je zašedlá.
9. **Chyba vzorce:** vzorec se neuloží, zůstane v poli červeně se zprávou „Neznámá míra „šířkaa“. Myslel jste
   „šířka“?“ a odkazem **Opravit na šířka**. Díl se kreslí podle posledního platného vzorce barvou chyby a kresba
   to říká větou dole. Zkouška rozsahů je do opravy zašedlá.
10. **Změnit slovy** (cesta přes AI z PS4) zůstává: pole nahoře v panelu šablony (A, B) nebo v hlavě (C).
11. **Obrys dílu (PS7)** se kreslí v Editoru 2D ve stejném okně jako obrys dílce skříně. Panel **Obrys dílu** je
    v pravém sloupci první (dnes je pod Hladinami a Vlastnostmi a na 768 px není vidět): stav „Uzavřený obrys
    1200 × 600 mm“, Při změně měr (Natáhnout s dílem / Držet přesný tvar), Vytáhnout (Nahoru / Dopředu / Do
    strany). V kresbě je modrý čárkovaný rámeček rozměru dílu a šedě ostatní díly.
12. **Rezerva pro pozdější tvary** (`navrh-3d-tvary.md` kap. 6): nabídka Přidat díl je mřížka po čtyřech, kam
    přibudou Rotace, Přechod a Přechod s prohlubní; jejich volby (profil a osa, seznam obrysů s výškami, okraj
    a hloubka prohlubně) přijdou pod pole Tvar v panelu dílu. Poloha, opakování a materiál se nemění.

## 4. Co maketa neřeší

- Záložky Funkce, Uložení a Značka z `navrh-jednotny-predmet.md` jsou jen jako sekce / záložka **Předmět**
  (značka kusů, funkce, kam se dá uložit); jejich podrobný obsah maketa nekreslí.
- Úchopy dílů v kresbě (táhnutí myší) a kreslení dráhy profilu.
- Nabídka **Další ▾** v hlavě (uložit do knihovny, export, smazat šablonu) – obsah podle editoru skříně.

## 5. Zdroj makety

Skript, který obrázky skládá (`build.mjs`, `ui.mjs`, `draw.mjs`, `css.mjs`, `icons.mjs`), a snímky všech obrázků
jsou ve sdílené složce poznámek sessions, podsložka `editor-sablon-maketa`. Styly berou hodnoty z
`apps/web/src/styles/theme.css`. Kontrolované byly místní snímky se stejným HTML v obou motivech a obou
velikostech; plátno artifactu samo v prohlížeči otevřené nebylo.
