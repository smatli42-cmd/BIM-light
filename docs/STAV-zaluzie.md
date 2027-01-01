# Stav: venkovní žaluzie u oken

Zadání a příklady: `docs/navrh-venkovni-zaluzie.md` (návrh i hotová funkce schváleny 31. 12. 2026). **Zapnuto natrvalo**,
přepínač smazaný; ukázka `?ukazka=zaluzie`. Kód: `packages/core/src/window/shading/`, příkaz `window.setShading`, dotazy `window.list` (shading)
a `window.facade`.

## Jak to drží pohromadě

- Ukládá se jen nastavení: `shading` u typu okna, úprava kusu v `fill.shading`. Míry počítá `box.ts` v rámci ostění
  (`reveal/build.ts`), takže řez, půdorys, pohled, 3D i výkaz berou stejná čísla.
- Kresba se řídí položkami `window.shadingPlan`, `shadingBox`, `shadingBlind` a `shadingRails` (u dveří `door.*`).

## Rozhodl Code (změnitelné)

1. **Kus přepisuje typ po jednotlivých hodnotách.** Prázdná hodnota = podle typu, `shading: null` = tento kus stínění nemá.
   Úprava kusu přežije záměnu typu okna.
2. **Provedení podle skladby:** před nosnou stěnou není izolace → přiznaný; vrstvy na líci jsou jen omítky nebo povrchové
   úpravy → pod omítkou; jinak za obkladem. Lícová cihla před izolací se bere jako obklad.
3. **Nad oknem s kastlíkem se obklad ani omítka nezalamuje** k rámu, kastlík je tam místo ní. Spodní hrana kastlíku je
   spodní hrana zateplení přes rám.
4. **Kastlík, který se nevejde, se nekreslí ani neřeže.** Příkaz ho odmítne a nabídne přiznaný. Když se nevejde až po
   změně stěny, okno zůstane a program na to upozorní.
5. **Skrytý kastlík** (styl pohledu) nechá výřez v izolaci – patří stavbě, ne kresbě.
6. **Nízký ručně zadaný kastlík:** svazek dosedá na jeho spodní hranu a co se nevejde, vyčnívá dolů.
7. **Zkratka v půdorysu** (VŽ žaluzie, VR roleta, VS screen) stojí před lícem u konce kastlíku, osa okna patří kroužku
   s označením. Jde vypnout u položky kresby.
8. **Výkaz vrstev stěn** odečte jen objem, který kastlík zabral. Plocha izolace ani obkladu se nemění. Izolaci jiného
   materiálu za kastlíkem výkaz do vrstvy stěny nepočítá.
9. **Fasáda** = okna obvodových stěn stejného směru (do 1°) ve všech podlažích budovy, i když neleží v jedné rovině.
   Berou se i balkonové dveře a HS portál, vchodové dveře ne. Nastavení dostanou jednotlivé kusy, ne typ.
10. **„Celý typ“** uloží nastavení do typu a úpravy jednotlivých kusů zruší, ať je celý typ opravdu stejný.
11. **Barva bez kódu odstínu** se vypisuje svým zápisem (#rrggbb); starý kód RAL by jinak zůstal u jiné barvy.
12. **Roleta a screen:** schránka stojí na spodní hraně kastlíku a je čtvercová. Roleta má na pohledu spáry po 40 mm, látka jen spodní
    lištu. Přiznaný kastlík rolety je sám schránkou, proto se schránka uvnitř nekreslí podruhé.
13. **Meze výroby** (šířka, plocha, klika) hlídá program jen u žaluzií, protože u rolet a screenů je návrh neuvádí. Mimo meze jen upozorní.
14. **Kastlík naráží:** na jiný otvor téže stěny, na desku před nosnou stěnou a na vršek stěny nebo střechu. Jen upozornění, nic se neposune.
15. **Výpis stínění a sloupec Stínění** se v nových projektech nezakládají samy, přidávají se přes *+* u Výkazů a v nastavení
    výpisu oken. Jsou v ukázce.
16. **Ukázkový dům žaluzie nemá**, ať jeho výkresy zůstanou stejné. Ukazuje je scéna `zaluzie`.
17. **IFC:** žaluzie `JALOUSIE`, roleta `SHUTTER`, screen `USERDEFINED`. Výřez kastlíku je ve stěně druhý `IfcOpeningElement`.
18. **Celá fasáda** dostane i výchozí hodnoty (stažení, lišty, barva). Jen míry kastlíku, které má cílový typ zadané ručně, platí dál,
    protože patří jeho skladbě.
19. **Známá mez:** když rovina půdorysu protne přímo kastlík (velmi nízké okno), půdorys nakreslí jeho obrys, ale izolaci pod ním
    nevyřízne. Řez, 3D i výkaz ji vyříznutou mají.
20. **Hloubka kastlíku podle lamely** (nález z praxe 1. 1. 2027): uvnitř 130 mm pro Z-90 a C-80, 120 mm pro Z-70. Zdroje (čteno 1. 1. 2027):
    - Isotra, technický manuál purenitového boxu, str. 14: vnitřní hloubka „pro většinu typů žaluzií“ 130 mm.
    - Labona, [Jak funkčně zabudovat venkovní žaluzie](https://www.labona.cz/blog/jak-funkcne-zabudovat-venkovni-zaluzie-1): box bez izolace 160 pro
      lamely 80 a 90 (po odečtení desek 2 × 15 uvnitř 130), 150 pro lamely 65 a 70 (uvnitř 120). Přiznaný box 130 pro 80, 140 pro 90.
    - Univers, [Venkovní žaluzie v novostavbě](https://www.univers.cz/venkovni-zaluzie-v-novostavbe-6-veci-ktere-musi-byt-hotove-pred-zateplenim-jinak-se-bude-sekat-do-fasady/):
      nejmenší hloubka kastlíku Z-70 120, C-80 130, Z-90 140 mm.

    **Rozpor u Z-90:** 140 podle Univers a přiznaného boxu Labona, 130 podle Isotry a podomítkového boxu Labona. Univers neříká, jestli jde o vnitřní, nebo vnější
    míru. Zůstává 130 ze schváleného návrhu; u konkrétní dodávky ověřit u výrobce.
21. **Hloubka se zapisuje jen při založení stínění nebo změně lamely** a jen tam, kde se liší od dřívější společné hodnoty 130 (tedy u Z-70). Z-70 založená dřív ji
    zapsanou nemá a zůstává na 130. Hloubku rovnou výchozí hodnotě své lamely bere program jako nezadanou a při změně lamely ji přenastaví.
22. **Nabídka hloubky** je po 5 mm dolů, nejméně šířka lamely. Sama se nepoužije; příkaz stínění dál odmítne, dokud ji uživatel nebo AI nezadá.
