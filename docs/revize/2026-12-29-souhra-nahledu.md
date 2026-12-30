# Souhra čtyř náhledů před schválením (29. 12. 2026)

**Všechny čtyři schválil uživatel 30. 12. 2026 a jsou v `main`; zpráva zůstává jako záznam.**

Zkoušeno jen místně, nic se neslučovalo do `main`. Poprvé na `main` z 29. 12. (`3bf01b7f8`), podruhé v noci na 30. 12.
na `main` s dalšími 60 commity a s novými verzemi P11 a kresby stavby. Pořadí i konflikty níže platí pro druhou
zkoušku. Zkoušené náhledy: `podhledy-p10` (formát 197), `podhledy-p11`,
`zakryvani` a `kresba-stavby`.

## Závěr

Všechny čtyři jdou sloučit společně. Program se přeloží bez chyb, 319 zlatých snímků se nakreslí a z 16 721 testů
spadly v druhé zkoušce tři na čas (most k AI dvakrát, křeslo ušák; přetížený počítač, samostatně prošly). V kresbě se nic nezmění **až kombinací**: změněné je přesně
to, co mění jednotlivé náhledy, a žádná změna se neztratí. Každý jde schválit i odmítnout zvlášť.

Chyba, která vznikala jen spojením P10 a P11, je opravená v náhledu P11 (níže).

## Pořadí slučování

| # | Náhled | Proč tady | Co je potřeba |
|---|---|---|---|
| 1 | `podhledy-p10` | mění formát dat na 197, ať na něm ostatní stojí | 1 konflikt v převodu formátu, viz níže |
| 2 | `podhledy-p11` | sahá na stejná místa jako P10 | 8 konfliktů, všude nechat obojí |
| 3 | `kresba-stavby` | mění nejvíc kreseb | jen přegenerovat snímky (s `main` už je srovnaný) |
| 4 | `zakryvani` | s ostatními se potká jen ve snímcích | přegenerovat snímky |

Odmítne-li uživatel některý, pořadí zbylých platí dál.

**Schválí-li P10 i P11**, je sloučení už připravené: místní větev `claude/podhledy-p10-p11` (session podhledů, zatím
neodeslaná). Obsahuje oba kroky převodu formátu, s dnešním `main` nemá konflikt a řádky 1 a 2 nahradí. Schválí-li jen
jeden, slučuje se jeho náhled podle tabulky. Celé testy této větve tahle zkouška nepouštěla.

## Konflikty

- **P10 × main:** `persistence/migrations-dev.ts`. Krok `195` nechat z `main`
  (`keepSheetNames(perforatedCeilings(data))`), za něj krok `196` z P10. Kdyby zůstala verze z P10, starším projektům
  by se přejmenovaly hotové výkresy.
- **P11 × main:** `app/boot.ts`. Hlavička funkce z `main` (`fit: Fit`), pod ni řádek P11, který zastaví psaní AI.
- **P10 × P11:** `apps/web/src/flags.ts`, `interaction/tools/ceiling-tool.ts`, `ui/ceiling/SetCeiling.tsx`,
  `core/src/commands/ceiling/all.ts`, `docs/STAV-podhledy.md`, `docs/napoveda/prvky/podhledy.md` – všude nechat obojí.
  `samples/scenes-moduly.gen.ts` se negeneruje rukou, stačí `npm run scenes`.
- **kresba-stavby × main:** žádné, autor náhled srovnal. Se zbytkem jen snímky.
- **zakryvani × kresba-stavby:** jen snímky domu (`dum`, `dum-podkrovi`, `rezy`, `export-pdf`, `popis-skladeb`,
  `ui-pripominky`, `3d-lista`, `3d-na-vykrese`, `3d-povrchy`).
- **zakryvani × main, × P10, × P11:** jen snímky `linka` a `zakryvani-pudorys`. Náhled je s dnešním `main` už srovnaný.

Snímky se nikdy neslučují ručně: vzít kterékoli a zapsat znovu `ZLATE_SNIMKY=zapis npx vitest run tools/golden-drawings`.

## Co se změní v kresbě

Počty jsou z první zkoušky.

| Náhled | Změněných kreseb | Ukázek |
|---|---|---|
| P10 | 15 | 1 nová |
| P11 | 8 | 1 nová |
| zakryvani | 120 | 36 |
| kresba-stavby | 270 | 24 |
| všechny | 365 | |

Zakrývání a kresba stavby mění společně 48 půdorysů rodinného domu: první čáry nábytku, druhá čísla kót. Rozbor jde po
kresbách, ne po jednotlivých čarách, takže u těchto 48 stojí za to podívat se na jeden výsledný půdorys očima.

## Chyby, které vznikají spojením

1. **P10 + P11, „Popsat slovy“ v podkroví (opraveno).** Popis neřekl nic o šikminách a podhled „pod krokvemi“, který
   se vrátil beze změny, přišel o hřeben. Oprava je v P11 (`23355b5e9`). Ověřeno po spojení na ukázce podkroví:
   hřeben zůstane.
   Popis pro AI v náhledu P11 o šikminách mlčí; sklony, kolínko a výšku hřebene dostane až z připravené větve.
2. **kresba-stavby + main, kóty skryté fází (opraveno).** Viditelné číslo mohlo uhnout kótě, kterou výkres fáze
   nekreslí. Oprava je v náhledu kresby stavby (`e6c2746c4`).

## Zkoušky dvojic

První zkouška, `main` z 29. 12.: každá dvojice se sloučila zvlášť a prošla kontrolou typů a testy jádra bez jediné chyby.
Na pořadí ani na tom, které z nich uživatel schválí, tedy nezáleží.

| Dvojice | Testů prošlo |
|---|---|
| P10 + P11 | 3859 |
| P10 + zakryvani | 3852 |
| P10 + kresba-stavby | 3872 |
| P11 + zakryvani | 3834 |
| P11 + kresba-stavby | 3854 |
| zakryvani + kresba-stavby | 3846, navíc 317 zlatých snímků |

## Připraveno ke schválení (30. 12. 2026)

Místní větev `claude/ctyri-nahledy` (session podhledů, neodeslaná) má všechny čtyři náhledy nad `main` ze 30. 12., snímky
přegenerované, commit `fa290dd49` (`main` po vlaku 1957 a opravy podkroví). Celé testy (17 155) prošly na `436217ef5`, před posledním
sloučením `main`; po něm prošly dotčené testy (15 199), zlaté snímky, převod formátu 197 na souborech z vydání 1 i 2 a 76
testů v prohlížeči pro podhledy, kóty a zakrývání. Schválí-li uživatel všechno, stačí do ní sloučit čerstvý `main`, přegenerovat snímky, u přepínačů
`podhledy-podkrovi` a `podhledy-slovy` použít `/zapnout-flag` a odeslat do `auto/`.

Při prvním sloučení se změnilo 365 kreseb, z toho 48 společných pro zakrývání a kresbu stavby; žádná nečekaná. Pozdější
opravy náhledů počty trochu posunuly.

**Odmítne-li některý**, z hotové větve se nevyjímá. Založí se nová z `main` a sloučí se jen schválené:

| Bez | Sloučit v pořadí | Střet v kódu |
| --- | --- | --- |
| P10 | `podhledy-p11`, `kresba-stavby`, `zakryvani` | kóta celé stěny a poloha čáry kóty |
| P11 | `podhledy-p10`, `kresba-stavby`, `zakryvani` | kóta celé stěny a poloha čáry kóty |
| kresby stavby | `claude/podhledy-p10-p11`, `zakryvani` | žádný |
| zakrývání | `claude/podhledy-p10-p11`, `kresba-stavby` | kóta celé stěny a poloha čáry kóty |

Střet s kresbou stavby se řeší stejně ve všech třech variantách: z větve `claude/ctyri-nahledy` se vezmou celé čtyři soubory
`commands/dimension/whole-wall.ts`, `dimension/layout.ts`, `dimension/row.ts` a `dimension/whole-wall.test.ts`. Pozor na
`row.ts`: git u něj střet nehlásí, ale bez převzetí v něm zůstane starý výpočet přes `lineAnchor` a neprojdou typy. Snímky
vždy přegenerovat. Bez P10 se formát dat nemění a zůstává 196. Varianty jsou ověřené zkušebním sloučením, ve všech
třech s kresbou stavby prošly typy a testy kót a zakrývání, celá sada v nich neběžela.

Při prohlídce se našlo a v náhledech opravilo: celková kóta domu ležela na písmenu řezu, na fasádě zůstaly útržky čar
(kresba stavby); čára nad valbou,
kóta kolínka přes číslo v řezu 1 : 100 a odmítnutá míra zůstávající v poli (P10); mlčení po odmítnutém návrhu AI (P11).
Kde se v řezu 1 : 100 kóta kolínka vedle čísla nevejde, nekreslí se. Kóty 2 500 a 500
přes střechu, které zakládal výkres podhledů, v podkroví už nevznikají; soubor, kde jsou uložené, je má dál. Zbývá: číslo
výšky kolínka v řezu 1 : 100 může protnout vodorovná čára kót.

Dvě drobnosti P10 z nezávislé kontroly jsou opravené: smazání podhledu bere i předstěny, které založil (upravenou ručně,
s otvorem nebo kótou nechá a řekne proč), a podhled založený pod krokvemi má po přepnutí na rovný rozumnou výšku.
