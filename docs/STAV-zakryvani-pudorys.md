# Stav: zakrývání nábytku v půdorysu podle výšky

Zadání uživatele 26. 12. 2026 (schváleno slovy „Ano, postavit“): nižší části nábytku má v půdorysu skrýt vyšší kus;
v Revitu to obcházel neviditelnou modelovou čárou. Ukázka `?ukazka=zakryvani-pudorys`, nápověda
`docs/napoveda/prvky/zakryvani-nabytku.md`. Náhled `nahledy/zakryvani-pudorys`, **čeká na schválení**.

## Akceptační list

1. **Automaticky podle výšky, po dílech.** Sedák pod deskou stolu zmizí, opěradlo mimo desku zůstane; částečně
   zakrytá čára se rozdělí. Skříně, stoly, sestavy, pracovní desky, předměty, spotřebiče, čalounění i kus na kusu.
   Skutečný tvar dílu včetně oblouků a otvorů (otvorem v desce je vidět dřez).
2. **Zakrytá část** podle položky stylu: nekreslit (výchozí), nebo jemně čárkovaně.
3. **Kusy celé nad rovinou řezu:** zakryjí spodní (Studie) / čárkovaně a nezakrývají (Projekt) / nekreslit. Vysoká
   skříň, kterou rovina protíná, zakrývá vždy.
4. **Výjimka u kusu:** Podle výšky / Vždy navrchu / Vždy vespod, i pro víc kusů; příkaz pro AI a dotaz „proč a čím“.

Hrany: výběr, přichycení a kóty zakrytého kusu fungují; značky otevírání, texty, kóty a elektro se nezakrývají; vlastní
2D značka zakrývá obrysem ve výšce předmětu; sklo nezakrývá; stejná výška a dotyk nic; natočené kusy skutečným tvarem.

## Jak je to postavené

- Jádro `packages/core/src/plan-cover/`: `coverFurniture` pracuje nad hotovými čarami skříní, předmětů a desek
  (`draw-view.ts › drawFurniture`), výšky bere z 3D těles. Jedna funkce pro obrazovku, SVG, PDF i DXF.
- `stands-on.ts` – co na čem stojí: deska barového pultu ve výšce 1100 patří ke skříňkám pod ní, proto se nebere jako
  kus nad rovinou řezu.
- `remember.ts`, `piece.ts`, `cover.ts` – paměť podle kusu: při posunu jednoho kusu se přepočítají jen on a kusy, kterých
  se dotýká. Test „paměť dává stejný výsledek jako výpočet od začátku“.
- Styl: `furniture.covered`, `furniture.above`, `furniture.glass`. Data: nepovinné `planOrder` u skříně, předmětu
  a pracovní desky, `SCHEMA_VERSION` 177. Příkaz `furniture.setPlanOrder`, dotaz `furniture.planCover`.

## Rychlost (posun jednoho kusu, medián, měřeno místně 26. 12. 2026)

| Model | Kresba nábytku | Zakrytí navíc | První výpočet |
| --- | --- | --- | --- |
| Ukázkový dům, Studie | 8 ms | 0,2 ms | 22 ms |
| 200 kusů, hrubá | 2,3 ms | 1,0 ms | 29 ms |
| 200 kusů, střední | 2,4 ms | 1,0 ms | 23 ms |
| 200 kusů, jemná | 3,8 ms | 1,5 ms | 25 ms |

## Rozhodl Code (k potvrzení)

1. **Praxe.** Revit pořadí mezi rodinami spolehlivě neřeší (jen u čar a výplní uvnitř rodiny), odtud obcházky;
   Archicad má ruční pořadí kreslení (14 úrovní, *Bring to front*). Automatika podle výšky + ruční výjimka pokrývá obojí.
   Zvláštní české pravidlo pro horní skříňky jsme nenašli; čárkovaně nad rovinou řezu je obecné pravidlo výkresu.
2. **Značky otevírání, vysunutí a posuvu** se nezakrývají ani pod horní skříňkou (říkají, kudy se kus otevírá). Při
   volbě „nekreslit“ zmizí s kusem.
3. **Kus na jiném** (nástavec na pultu, deska na skříňkách) se vůči rovině řezu posuzuje podle spodku celku.
4. **Vždy navrchu** u horní skříňky = kreslí se plně a zakrývá ve všech stylech; u skla zakrývá i sklo. Mezi kusy se
   stejným pořadím rozhodne výška.
5. **Styl Nábytek a Elektro** má horní kusy čárkovaně jako Projekt, tenkým perem 2.
6. **Vlastní výkres atypu a sestavy, editor** ukazují svůj kus vždy celý.
7. Hrana ležící přesně na obrysu vyššího kusu zůstává (dotyk). Čáry už čárkované uvnitř kusu se v zakryté části
   nekreslí ani při zapnuté čárkované.
8. **Židle, které jsou jen značkou u stolu** (šablona stolu s počtem židlí), se pod deskou také nekreslí. Nejsou to
   kusy v modelu, proto je pod deskou neukáže ani volba čárkovaně, sklo nebo *Vždy vespod*; k tomu slouží vložené židle.
9. **Kulatý a tvarovaný kus** má v Projektu skutečný obrys; dosud se kreslil obdélník kolem něj a zakrývání by na něj
   nesedělo.
10. **Digestoř** měla čárkovanou čáru napevno v šabloně, teď o ní rozhoduje volba stylu pro horní kusy.
11. **Formát 177**, ne 178 podle zadání: hlídač dovolí jen +1 proti `main` (tam je po etapě 7 formát 176). Kdo se bude
   slučovat později, přečísluje.

## Zbývá

- U samotného předmětu je volba pořadí až na stránce *Typ a šablona*; patří na hlavní stránku panelu
  (`cabinet-menu/item/ItemPanel.tsx`, jedna řádka `<PlanOrder>`), až na panelu nebude pracovat jiná session.
- Vzorový půdorys kuchyně od uživatele: podle něj případně změnit výchozí volbu horních skříněk.
