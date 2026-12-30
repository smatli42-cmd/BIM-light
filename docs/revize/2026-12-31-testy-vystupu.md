# Testy výstupů: výkazy, IFC, soubory, terén, kontroly (31. 12. 2026)

Poslední část řady (předchozí `2026-12-30-testy-kresby.md`). Do výpočtů, jejichž čísla odcházejí z programu ven, se
postupně vložilo 239 schválných chyb. K tomu přibyly zákony: součty se nesmí změnit filtrem, seskupením ani otočením domu.
Našly se dvě malé skutečné chyby, obě jsou opravené. Formát dat se neměnil.

## Opravené chyby

| Co bylo špatně | Příklad | Teď |
|---|---|---|
| IFC: střecha vikýře, jejíž vrstvy končí v pokosu na hlavní střeše, měla v souboru o 2 % menší objem | výkaz 3,102 m³, IFC 3,038 m³ | IFC = výkaz = 3D |
| Výpis dílců: dva stejné seříznuté dílce se po natočení skříně rozdělily na dva řádky | dvířka 2 ks → levá „799“ a pravá „799/798“ | jeden řádek, 2 ks |

Chyba v IFC je i v kandidátovi vydání 3 (ověřeno na 8693b1342). Projekt ani výkaz se nemění, stačí nový export.

## Zákony, které teď hlídají testy

- **Součet dílů = celek:** každý výkaz podle podlaží, stavu a varianty dá dohromady totéž co bez filtru; seskupený výkaz
  má stejné součty jako rozepsaný (`schedule/zakony.test.ts`).
- **Řádky výkazu = prvky modelu:** stěny, desky, místnosti, okna, dveře, střešní okna, schodiště, nábytek, spotřebiče
  a zařizovací předměty.
- **Otočený a zrcadlený dům má stejné výkazy** (`schedule/otoceni.test.ts`). Jednou ověřeno na všech ukázkách; v testech
  jich zůstalo sedm, aby byly rychlé. Liší se jen počty řezaných dlaždic, protože spáry drží osy půdorysu.
- **IFC = výkaz = 3D** pro objemy střech; v IFC je jen hlavní model, plocha izolace základů a rozměry pracovní desky sedí.
- **Izolace střechy s přesahem pokryje přesně půdorys domu**, i v úžlabí a u různých sklonů.
- **Terén:** síť se zaměřením přes kraj je celá, mimo síť výška není, bouraný dům výkop nedělá.
- **Slunce a S-JTSK:** vzorový příklad EPSG, časová rovnice, dny změny času.
- **Soubory:** neplatná verze formátu a projekt bez pohledů se odmítnou se zprávou. Uložit → otevřít → uložit je totéž
  hlídaly testy už dřív.

Doplněno je i pět míst z minulé zprávy, u kterých by chyba vadila víc (kóty po zrušení oblouku, přístroj v desce stolu,
volno před předmětem, počátek spár po otočení, výška zrcadlené střechy).

## Co testy poznaly

| Oblast | Vloženo | Poznaly | Neprošlo |
|---|---|---|---|
| Výkazy, výpočty | 24 | 19 | 5 |
| Výkazy, jednotlivé zdroje | 34 | 14 | 20 |
| Základy | 20 | 14 | 6 |
| Skladby a stropy pod střechou | 16 | 11 | 5 |
| Plochá střecha | 14 | 11 | 3 |
| Přesahy střech | 14 | 9 | 5 |
| Atiky | 12 | 8 | 4 |
| Schodiště a zábradlí | 14 | 9 | 5 |
| IFC | 15 | 8 | 7 |
| Ukládání a převody | 20 | 15 | 5 |
| Terén | 30 | 13 | 17 |
| Slunce a S-JTSK | 10 | 5 | 5 |
| Kontroly s mezí | 16 | 12 | 4 |

Čísla jsou stav před doplněním testů. U neprošlých se zkoušely ještě testy z jiných složek; co zůstalo, na výsledku buď
nic nemění, nebo jde o místa níže.

## Co zůstalo zapsané

- **Monolitické schodiště bez skladby není ve výpisu dílů** (dřívější „Rozhodl Code“ 152): jeho beton je v IFC a ve 3D, ale
  v žádném výkazu. Ukázka `schodiste-podesta-teleso`: 1,53 m³. Doporučení: přidat mu jeden řádek „Těleso schodiště“.
- **Základy filtrované podle stavu** nedají přesně celek: `zaklady-odskoky` má bednění boků 61,02 m² místo 60,17 m²,
  protože styk se základem jiného stavu se neodečte. Bez filtru je číslo správné. Neměnilo se.
- **Kraj sítě terénu:** kde ho kříží hranice zaměření, zůstává mezera do jednoho pole sítě. Je jen vidět, čísla nemění.
- **Varianty:** otvor ve stěně s vlastní variantou by se do IFC zapsal. Program dnes varianty založit neumí, takže to nastat
  nemůže; vyřešit, až přibudou.
- **Legendy a seznamy** (typy stěn, skupiny, výkresy, situace, elektro) filtr podle stavu nebere v úvahu.
- **Kubatury terénu** program nepočítá, jen výkopy základů. Šablony (`standards`) žádné číselné meze nemají.
- **Čeká na rozhodnutí už z dřívějška:** plocha střechy s vikýřem (výkaz × krytina, `2026-12-29-vystupy.md`) a stíny podle
  skutečného severu (`2026-12-30-situace-a-most.md`).
