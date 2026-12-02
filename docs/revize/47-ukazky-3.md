# 47 – Ukázky, 3. část

Rozsah: `packages/core/src/samples/`, soubory `scenes-okna.ts` až `vyskova-sipka-sample.test.ts` – 31 souborů
(z toho 4 testy). Cesty jsou od `packages/core/src/`. Postup čtení stejný jako v části 46.

## Nálezy

**47-1 | roof/projection.ts:53–54, covering/polygon.ts:43–59 (`robust`); ukázka samples/scenes-vikyr-strecha.ts | A | střední | jisté**
V ukázce „vikyr-strecha“ (sedlová střecha se dvěma střechami vikýřů) spadne kreslení automatického pohledu
„Východní“ výjimkou knihovny na sjednocení mnohoúhelníků („Unable to find segment … in SweepLine tree“).
Příčina: obrys střechy v pohledu se skládá sjednocením průmětů všech trojúhelníků tělesa; dva body se liší
o 5·10⁻¹³ mm (2024,2999999999997 × 2024,3000000000002) a knihovna takové skoro shodné hrany neunese.
Pojistka `robust` (zaokrouhlení na 0,01 a 0,1 mm a nový pokus) tady nepomohla a chybu pošle dál. Protože
kreslení řezu nemá zachycení chyby po prvcích (34-1, 31-x), nevykreslí se celý pohled. Ověřeno dočasným testem
v Node; ostatních 90 ukázek (127 půdorysů, 432 řezů a pohledů) se vykreslí.
Návrh: průměty zaokrouhlit už před sjednocením (ne až po chybě), a když sjednocení přesto selže, vrátit
jednotlivé průměty bez sjednocení (horší obrys místo žádného pohledu). Nejdřív test, který ukázku vykreslí
(45-1).

## Bez nálezů

Recepty `scenes-okna.ts`, `scenes-pismo-kot.ts`, `scenes-podlazi.ts`, `scenes-pohledy.ts`,
`scenes-potvrzeni.ts`, `scenes-presah-strechy.ts`, `scenes-presun.ts`, `scenes-priority.ts`,
`scenes-rezy-desky.ts`, `scenes-rovina-rezu.ts`, `scenes-schodiste*.ts`, `scenes-skupiny.ts`,
`scenes-stena-tvar.ts`, `scenes-steny-z.ts`, `scenes-strecha-podlazi.ts`, `scenes-strechy.ts`,
`scenes-strop-strecha.ts`, `scenes-tab-karta.ts`, `scenes-tram-v-rezu.ts`, `scenes-trasovani.ts`,
`scenes-typy-car.ts`, `scenes-ui.ts`, `scenes-upravy.ts`, `scenes-vikyr-typ.ts`, `scenes-vikyr.ts`,
`scenes-vyskova-sipka.ts`, `scenes-zabradli*.ts`, `skupiny-parts.ts` a testy této části. Scény „vikýř bez stěn“ mažou stěny vytvořené generátorem
příkazem `wall.delete`; vikýř si smazané díly pamatuje (`removed`), takže je znovu nevytvoří – ověřeno v kódu
(`dormer/generate.ts`).
