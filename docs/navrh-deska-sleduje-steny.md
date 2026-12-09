# Návrh: podlaha a strop sledují stěny (k odsouhlasení)

Připomínka uživatele 2026-12-09: „Když mám místnost ze stěn a vytvořenou podlahu a strop a posunu stěny, tak se
tyto dvě desky nezmění. Potřebuji, aby měnily tvar podle stěn.“ Stav: **návrh, kód se zatím nepíše.**

## 1. Co je dnes a proč se deska nezmění

Jádro vazbu obrysu desky **už má** (2026-11-27, `packages/core/src/slab/link.ts`, `STAV-archiv-2.md`):
deska nese `link` = místnost (`{ kind: 'room' }`, jen podlaha) nebo smyčka stěn (`{ kind: 'walls', boundary:
'face' | 'core' }`); po každém příkazu `followSlabs` obrys přepočítá. Ruční změna obrysu vazbu zamkne (`locked`).
Test jádra (posun pravé stěny o 1 m) ověřil: podlaha z místnosti i deska podle stěn se **přepočítají**.
Uživatelova deska se přesto nezmění – zkouškou příkazů (2026-12-09) jsou tři příčiny:

1. **Výchozí metoda nástroje Deska je Mnohoúhelník** (`apps/web/src/session/slab-defaults.ts`). Obrys
   obkreslený po lících stěn je ruční – vazba se vůbec neuloží. Metody Podle místnosti / Podle stěn jsou
   schované ve výběru metody a uživatel o nich nemusí vědět.
2. **Posun výběru, ve kterém je i deska, vazbu zamkne.** Výběr oknem kolem místnosti chytí stěny i podlahu
   a strop; `selection.move` pak desku posune jako celek (obrys se nedeformuje, jen přesune) a pravidlo
   „obrys změněn příkazem = ruční úprava“ vazbu zamkne. Od té chvíle deska nesleduje už nic. Zamčení je
   vidět jen v info boxu desky.
3. **Strop nejde navázat na místnost** – příkaz odmítne vše kromě podlahy (`slab.create` s `roomId`) a nástroj
   metodou Podle místnosti vždy vytvoří funkci `floor`, i když je vybraný typ ŽB strop.

Navíc: zámek je na celé desce – posun jednoho bodu odpojí i hrany, které uživatel neměnil.

## 2. Průzkum praxe

| Program | Jak deska vznikne | Co při posunu stěny | Ruční úprava / rozpad |
|---|---|---|---|
| **Revit** | Náčrt podlahy (Floor) – výchozí kreslicí nástroj **Vybrat stěny** (Pick Walls), volba „Prodloužit do stěny (k jádru)“ a odsazení; strop (Ceiling) i automaticky klikem do místnosti | Hrany z Pick Walls jdou se stěnou (podle praxe na fórech i při posunu stěn společně s podlahou). Praktici radí Pick Walls + odsazení místo zámků; častá chyba „podlaha nejde se stěnami“ = zapnutá volba Rozpojit (Disjoin) při přesunu | Každá čára náčrtu zvlášť: vybraná ze stěny drží vazbu, kreslená ručně je volná |
| **Archicad** | Deska kouzelnou hůlkou (Mezerník + klik) uvnitř stěn nebo zóny | **Nesleduje** – deska je pevný tvar, po změně se kreslí znovu hůlkou; jen automatické zóny umí „Aktualizovat zóny“, a to ručně | – (slabina, na kterou si uživatelé stěžují) |
| **Vectorworks** | Deska z vybraných stěn (Picked Walls) nebo vnitřní hranicí (Inner Boundary) | Hrana se **sama přepočítá** při posunu, změně tvaru, tloušťky i skladby stěny | **Hrany po jedné**: každá vázaná na stěnu, nebo ruční; přetvarování obrysu desku převede na ruční; ruční odpojení v Info paletě, deska zůstane na místě |
| **Allplan** | Podlahové plochy a podhledy jako součást místnosti | Jdou s místností | Nosné desky (stropy) vazbu nemají |

Zdroje: fóra Autodesk (Pick Walls, Disjoin), nápověda Archicadu „Updating Zones“ a fórum Graphisoft (hůlka),
nápověda Vectorworks „Automatically bounded and manual slab edges“, „Converting slab boundary associations“.

Závěr: standard pro náš program = **Revit + Vectorworks** (vazba po hranách, posun společně s deskou vazbu
nezruší, ruční úprava odpojí jen dotčené hrany). Archicad je tu vzor, jak to nedělat.

## 3. Návrh

### 3.1 Vazba po hranách (základy 16, 23, 24)

- Deska ve vazbě na stěny ukládá ke **každé hraně** obrysu vztah (uložený objekt, ne shoda souřadnic –
  jako napojení stěn ATSTART / ATEND): `{ wallId, side, boundary, offset }` nebo „ruční“ (pevné body).
  - `boundary`: vnitřní líc · líc jádra · osa · vnější líc jádra · vnější líc (Revit „k jádru“ + osa a vnější
    strany pro nosnou desku přes celé podlaží); `offset` v mm (kladně ven ze stěny).
  - Oblouková stěna dá obloukovou hranu (dnešní `outlineFromWalls` to umí, základ 23).
- Rohy = průsečík sousedních vázaných hran (jako dnes); vedle ruční hrany se ruční bod drží a vázaná hrana
  se k němu prodlouží / zkrátí po své nositelce.
- Podlaha / strop **podle místnosti** zůstává vazba na místnost (obrys od líce k líci i s ostrovy a proužky
  pod dveřmi) – je to vazba celé desky, hrany se počítají z místnosti.
- Migrace: dnešní `{ kind: 'walls' }` → všechny hrany vázané se stejnou `boundary`; `locked` → všechny
  hrany ruční (bez změny tvaru).

### 3.2 Kdy se vazba drží a kdy se rozpadne (Rozhodl Code podle Revitu a Vectorworks)

1. **Posun stěny** (táhnutí, M, šipky, kóta, změna tloušťky / skladby / referenční čáry) → vázané hrany jdou
   za ní. Beze změny proti dnešku.
2. **Posun výběru se stěnami i deskou**: deska se sama nepřesouvá, jen se přepočítá podle stěn (vázaná deska
   je „dítě“ stěn). Výsledek je stejný jako dnes u celé místnosti, ale vazba zůstane. Ruční hrany se posunou
   o vektor, jen když jsou ve výběru všechny stěny desky (posun celé místnosti).
3. **Posun samotné desky** (bez jejích stěn) = záměr uživatele → vazba se zruší, s upozorněním
   („Deska D1: vazba na stěny zrušena posunem“), nikdy potichu.
4. **Úprava bodu / hrany / kóta k hraně** → ruční jsou jen dotčené hrany (dnes celá deska); ostatní dál
   sledují stěny. Info box: „Vázáno 5 ze 6 hran“, tlačítko Obnovit vazbu.
5. **Smazání stěny** → její hrana se stane ruční v poslední poloze (Vectorworks, Revit), deska zůstane,
   upozornění v `notes`. Smazání místnosti → vazba zanikne jako dnes.
6. **Rozdělení stěny** → hrana se rozdělí na dvě vázané hrany (dnes obě části ve vazbě, tvar stejný);
   **sloučení** → hrany se sloučí.
7. **Stěny se rozejdou** (smyčka nejde uzavřít, hrana zmizí) → deska drží poslední platný obrys a hlásí
   „vazbu nejde spočítat“ (kontrola celistvosti), vazbu nemaže – po vrácení stěny se zase chytí.
8. **Otvory v desce** (`slab-opening`, schodiště, šachta) jsou samostatné prvky (základ 19) a vazba je nemění;
   ostrovy místnosti (sloup, komín) se u vazby na místnost počítají jako dnes.
9. **Kopie** samotné vázané desky je ruční (jako dnes). Kopie místnosti i se stěnami a deskami → vazba se
   přenese na nové stěny (v DS2 ověřit mapování id ve schránce).

### 3.3 Zakládání desek (rozhraní)

1. **Výchozí metoda nástroje Deska = Podle stěn** (Revit má Pick Walls jako výchozí kreslení náčrtu);
   metoda se pamatuje. Mnohoúhelník a obdélník zůstávají pro ruční desky (terasa, balkon).
2. **Mnohoúhelník, jehož hrana se přichytí na líc / osu stěny, tu hranu sám naváže** (Vectorworks
   Inner Boundary; vypnout jde volbou „Navazovat hrany na stěny“ ve výchozím nastavení desky).
3. **Podle místnosti** jde pro **každou funkci**: podlaha (skladba), strop / podhled místnosti i nosná deska;
   funkce se bere z vybraného typu (dnes se vnutí `floor`). Revit Automatic Ceiling, Archicad hůlka v zóně.
4. **Nosná stropní deska přes celé podlaží**: metoda Podle stěn s hranicí „vnější líc jádra“ (deska leží na
   zdivu, věnec a izolace vně) – klik na obvodové stěny, nebo Shift+klik = celá smyčka (vyhledá uzavřený
   obvod jako hůlka).
5. Vybraná vázaná deska ukazuje u hran malý znak vazby (řetízek) a v info boxu stav „vázáno / ruční /
   nejde spočítat“; na hraně jde vazbu zrušit nebo obnovit (místní nabídka).

### 3.4 Kde se počítá a co dostane AI (základy 6, 15)

- Přepočet zůstává v jádře v `followSlabs` (po každém příkazu, jeden krok Zpět s posunem stěny); UI nic
  nepočítá. Nový soubor `slab/edge-link.ts` (výpočet hran), `slab/link.ts` jen řídí přepočet.
- Příkazy: `slab.create` (`walls` s `boundary` / `offset`, `roomId` pro všechny funkce, `edges` = smíšený
  obrys), `slab.setEdgeLink { slabId, edge, wallId | null, boundary, offset }`, `slab.restoreLink`
  (celá deska nebo jedna hrana), `slab.unlink`; `slab.linkRoom` / `slab.linkWalls` zůstávají.
- Dotaz `slab.list` / `slab.get`: u každé hrany `{ wallId, boundary, offset } | 'manual'`, stav vazby
  (`ok` / `cannotCompute`) a počet ručních hran. AI tak pozná, proč deska nesleduje stěnu.
- Scénář AI: místnost ze stěn → podlaha a strop podle místnosti → posun stěny → plochy desek = plocha
  místnosti; posun celé místnosti výběrem → vazba drží.
- Nápověda: odstavec „Deska sleduje stěny“ v `docs/napoveda/prvky/` (desky), ukázka `?ukazka=deska-sleduje-steny`.

## 4. Etapy

| Etapa | Obsah | Model / effort |
|---|---|---|
| **DS1 – oprava hlášené chyby** | 3.2 bod 2 a 3 (posun s deskou vazbu nezamkne, posun samotné desky ji zruší s upozorněním); 3.3 body 1 a 3 (výchozí metoda Podle stěn, Podle místnosti pro všechny funkce); upozornění při zamčení vazby; testy, scéna, nápověda | Sonnet 5.5, high – malé, jasně ohraničené |
| **DS2 – vazba po hranách** | 3.1 a 3.2 body 4–7 (model hran, migrace, ruční jen dotčené hrany, smazání stěny → ruční hrana, stav „nejde spočítat“), hranice osa / vnější líc + odsazení, příkaz `slab.setEdgeLink`, dotazy, scénář AI | Opus 5.5, high – změna dat a migrace |
| **DS3 – kreslení** | 3.3 body 2, 4, 5 (mnohoúhelník navazuje hrany přichycené na stěnu, Shift+klik = celý obvod, znak vazby u hran, místní nabídka hrany); e2e | Sonnet 5.5, high |

Mimo rozsah: vazba střechy na obrys budovy (`STAV` – stejný mechanismus, samostatný krok), vazba výšky
desky na podlaží (už je, základ 12).

## 5. Rozhodl Code (k potvrzení)

1. Vzor Revit + Vectorworks (vazba po hranách), ne Archicad (bez vazby).
2. Mění se dřívější rozhodnutí 2026-11-27 „posun vázané desky = ruční úprava → zámek“: posun se stěnami
   vazbu drží, posun samotné desky vazbu zruší (s upozorněním); zámek je po hranách, ne na celé desce.
3. Výchozí metoda nástroje Deska = Podle stěn; Podle místnosti pro podlahu, strop i nosnou desku.
4. Smazaná stěna → ruční hrana v poslední poloze; neuzavřená smyčka → poslední platný obrys + hlášení.
5. Hranice hrany: vnitřní líc (výchozí), líc jádra, osa, vnější líc jádra, vnější líc; odsazení v mm.

## 6. Otázka pro uživatele

Když říkáte „strop“ místnosti: myslíte **nosnou stropní desku přes celé podlaží** (leží na zdech, hrana
na vnějším líci zdiva – pak ji v DS1 zakládáme Podle stěn s obvodovými stěnami), nebo **strop / podhled
jen v obrysu místnosti** (pak Podle místnosti jako podlaha)? Obojí bude umět, jde o to, co dát do DS1 jako
výchozí.
