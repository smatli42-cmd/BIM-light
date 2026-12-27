# Stav: zakrývání nábytku v půdorysu podle výšky

Zadání uživatele 26. 12. 2026 (schváleno slovy „Ano, postavit“): nižší části nábytku má v půdorysu skrýt vyšší kus;
v Revitu to obcházel neviditelnou modelovou čárou. Ukázka `?ukazka=zakryvani-pudorys`, nápověda
`docs/napoveda/prvky/zakryvani-nabytku.md`. **Schváleno uživatelem 27. 12. 2026** („Schvaluji zakrývání“).

## Akceptační list

1. **Automaticky podle výšky, po dílech.** Sedák pod deskou stolu zmizí, opěradlo mimo desku zůstane; částečně
   zakrytá čára se rozdělí. Skříně, stoly, sestavy, pracovní desky, předměty, spotřebiče, čalounění i kus na kusu.
   Skutečný tvar dílu včetně oblouků a otvorů (otvorem v desce je vidět dřez).
2. **Zakrytá část** podle položky stylu: nekreslit (výchozí), nebo jemně čárkovaně.
3. **Kusy celé nad rovinou řezu:** zakryjí spodní (Studie) / čárkovaně a nezakrývají (Projekt) / nekreslit. Vysoká
   skříň, kterou rovina protíná, zakrývá vždy.
4. **Výjimka u kusu:** Podle výšky / Vždy navrchu / Vždy vespod, i pro víc kusů; příkaz pro AI a dotaz „proč a čím“.
5. **Vlastní značka předmětu** (připomínka uživatele 26. 12. 2026): výška v každém místě značky je výška 3D tělesa pod
   ní, mimo těleso výška nejbližšího dílu. Zasunutá židle vyjde stejně s vlastní značkou i bez ní, platí i pro výplně.
   Bez tělesa: u sezení výška sedu, jinak výška předmětu.
6. **Pořadí i u typu** předmětu; u kusu přibylo *Podle typu* (výchozí) a kus má přednost. Volba je na hlavní stránce
   panelu židle.
7. **Značka 2D bez tělesa:** Vždy navrchu (výchozí) / Podle výšky se zadanou výškou / Vždy vespod.

Hrany: výběr, přichycení a kóty zakrytého kusu fungují; značky otevírání, texty, kóty a elektro se nezakrývají;
sklo nezakrývá; stejná výška a dotyk nic; natočené kusy skutečným tvarem.

## Jak je to postavené

- Jádro `packages/core/src/plan-cover/`: `coverFurniture` pracuje nad hotovými čarami skříní, předmětů a desek
  (`draw-view.ts › drawFurniture`), výšky bere z 3D těles. Jedna funkce pro obrazovku, SVG, PDF i DXF.
- `stands-on.ts` – co na čem stojí: deska barového pultu ve výšce 1100 patří ke skříňkám pod ní, proto se nebere jako
  kus nad rovinou řezu.
- `remember.ts`, `piece.ts`, `cover.ts` – paměť podle kusu: při posunu jednoho kusu se přepočítají jen on a kusy, kterých
  se dotýká. Test „paměť dává stejný výsledek jako výpočet od začátku“.
- `symbol-parts.ts` – díly vlastní značky: její obrys rozdělený podle těles předmětu; přesah po políčkách mezi hranami
  dílů. `fills.ts` – výplně a šrafy po dílech, ne podle výšky celého kusu.
- Značka 2D s volbou *Podle výšky* nebo *Vždy vespod* se kreslí s nábytkem (`plan-cover/draw.ts`), jinak jako dosud po něm.
- Styl: `furniture.covered`, `furniture.above`, `furniture.glass`. Data: nepovinné `planOrder` u skříně, předmětu,
  typu předmětu, pracovní desky a značky 2D (u ní i `planHeight`), `SCHEMA_VERSION` 178. Příkazy
  `furniture.setPlanOrder`, `symbol.update`, dotaz `furniture.planCover`.

## Rychlost (posun jednoho kusu, medián, měřeno místně 26. 12. 2026)

| Model | Kresba nábytku | Zakrytí navíc | První výpočet |
| --- | --- | --- | --- |
| Ukázkový dům, Studie | 8 ms | 0,2 ms | 22 ms |
| 200 kusů, hrubá | 2,3 ms | 1,0 ms | 29 ms |
| 200 kusů, střední | 2,4 ms | 1,0 ms | 23 ms |
| 200 kusů, jemná | 3,8 ms | 1,5 ms | 25 ms |

Židle s vlastní značkou (160 z 200 kusů, i s výplní): posun jedné židle přidá asi 1,7× tolik co bez značek. První
výpočet je asi 6× delší a opakuje se po změně typu nebo materiálu.

## Rozhodl Code (potvrzeno, schváleno 27. 12. 2026)

1. **Praxe.** Revit pořadí mezi rodinami spolehlivě neřeší (jen u čar a výplní uvnitř rodiny), odtud obcházky;
   Archicad má ruční pořadí kreslení (14 úrovní, *Bring to front*). Automatika podle výšky + ruční výjimka pokrývá obojí.
   Zvláštní české pravidlo pro horní skříňky jsme nenašli; čárkovaně nad rovinou řezu je obecné pravidlo výkresu.
2. **Značky otevírání, vysunutí a posuvu** se nezakrývají ani pod horní skříňkou (říkají, kudy se kus otevírá). Při
   volbě „nekreslit“ zmizí s kusem.
3. **Kus na jiném** (nástavec na pultu, deska na skříňkách) se vůči rovině řezu posuzuje podle spodku celku.
4. **Vždy navrchu** u horní skříňky = kreslí se plně a zakrývá ve všech stylech; u skla zakrývá i sklo. Mezi kusy se
   stejným pořadím rozhodne výška.
5. **Styl Nábytek a Elektro** má horní kusy čárkovaně jako Projekt, tenkým perem 2.
6. **Výkres kusu, sestavy a editor** ukazují svůj kus vždy celý (výkres kusu je pohled jen na něj, okolí v něm není).
7. Hrana ležící přesně na obrysu vyššího kusu zůstává (dotyk). Čáry už čárkované uvnitř kusu se v zakryté části
   nekreslí ani při zapnuté čárkované.
8. **Židle, které jsou jen značkou u stolu** (šablona stolu s počtem židlí), se pod deskou také nekreslí. Nejsou to
   kusy v modelu, proto je pod deskou neukáže ani volba čárkovaně, sklo nebo *Vždy vespod*; k tomu slouží vložené židle.
9. **Kulatý a tvarovaný kus** má v Projektu skutečný obrys; dosud se kreslil obdélník kolem něj a zakrývání by na něj
   nesedělo.
10. **Digestoř** měla čárkovanou čáru napevno v šabloně, teď o ní rozhoduje volba stylu pro horní kusy.
11. **Formát 178**: 177 mají posuvné dveře, které šly do `main` dřív.
12. **Výchozí výška značky 2D** při *Podle výšky* je 450 mm (sedák); značka zakrývá obrysem uzavřených čar a výplní,
    jinak obalem všech čar. Vůči rovině řezu se neposuzuje a pod vyšším kusem zmizí i její text. S touto
    volbou se kreslí v pořadí nábytku, tedy i pod stěnami; přes ně jde jen *Vždy navrchu*.
13. **Skříň a pracovní deska typ nemají**, proto u nich *Podle typu* není.
14. **Posuvné dveře:** osy kolejí a šipky posunu jsou značka otevírání, nezakrývají se. Kolejnice je díl skříně: vyšší
    kus ji zakryje a u horní skříně se nekreslí, stejně jako ostatní schované dílce. (Doplněno při připojení na
    posuvné dveře.)

## Zbývá

- Vzorový půdorys kuchyně od uživatele: podle něj případně změnit výchozí volbu horních skříněk.
