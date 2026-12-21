# STAV – 3D tvary parametrických předmětů

Návrh: `docs/navrh-3d-tvary.md` (kap. 5, 7, 8). Uživatel 2026-12-21 schválil fázi A i B, 2026-12-22 „Spustit 3D hned“.
Náhled dalších etap (od T2): `nahledy/tvary3d`, ukázka `?ukazka=tvary3d`; uživatel ho schválí najednou v T5.

## Etapy

| Etapa | Obsah | Stav |
|---|---|---|
| T1 | síť trojúhelníků v jádru: kontrola, řez, pohled, 3D | rozpracováno |
| T2 | rotace profilu, trubka po dráze | – |
| T3 | přechod mezi obrysy (loft) | – |
| T4 | prohlubeň | – |
| T5 | vestavěné zařizovací předměty (schválení vzhledu) | – |
| T6 | IFC předmětů | – |
| B | odečítání těles, import GLB | – |

## T1 – akceptační list (testy `packages/core/src/mesh/`, `item/mesh-item.test.ts`)

1. Zkušební koule R 100 je uzavřená a má kladný objem ≈ 4/3·π·R³; síť s chybějícím trojúhelníkem, s dvojitou hranou
   nebo s nulovým objemem kontrola odmítne českou hláškou.
2. Řez koulí 60 mm od středu = kruh o poloměru 80; řez mísou středem = tvar U; řez prstencem napříč = mezikruží
   (plocha s otvorem), svisle = dva kruhy. Dva překrývající se díly téhož materiálu mají v řezu jeden obrys.
3. Pohled na kouli = kruh R 100, na prstenec zepředu = kruh s otvorem, kterým je vidět prvek za ním.
4. Vyznačená hrana (okraj mísy) se kreslí jen tam, kde ji nezakrývá vlastní těleso ani bližší díl; hrana, která leží na
   siluetě, se nekreslí dvakrát.
5. Bližší předmět síť zakryje a síť zakryje vzdálenější předmět podle hloubky v daném bodě.
6. 3D: oblé plochy mají plynulé normály, hrana ostřejší než 25° zůstane ostrá; zrcadlený kus má normály ven.
7. Dva kusy stejného typu a měr sdílejí jednu síť (mezipaměť); síť nad 20 000 trojúhelníků na kus je chyba s cestou.
8. Dosavadní předměty beze změny: zlaté snímky stejné, formát dat stejný.

## T2 – akceptační list (testy `item-template/revolve.test.ts`, `tube.test.ts`, `ai/scenario-tvary-3d.test.ts`)

1. Kulaté umyvadlo ø 420 × 140 z rotace profilu (body s oblouky): obálka 420 × 420 × 140, uzavřená síť, řez středem = stěna
   mísy se zaobleným okrajem.
2. Oválné umyvadlo = stejný profil s měřítkem kolmo na osu (`scale: [1, "hloubka/šířka"]`): 560 × 400.
3. Rotace o 180° dá půlku s rovnými čely; profil z knihovny odsazený od osy (`offset`) dá prstenec.
4. Trubka po dráze: sifon ø 32 s ohyby R 40, se stěnou je v řezu dutá; vodorovná i svislá osa rotace.
5. Chyby s cestou: profil přes osu, úhel mimo 1–360, příliš velký poloměr ohybu, dráha se vrací, neznámý profil.
6. `itemTemplate.language / evaluate / flex` tvary popisují a zkoušejí; `evaluate` nevypisuje síť, jen počet trojúhelníků.
7. Půdorys: silueta shora a vyznačené hrany (vnitřní okraj mísy) podle podrobnosti jako u ostatních dílů.
8. AI jen příkazy založí umyvadlo na desku se sifonem a výřezem, změní průměr a zkontroluje řez; jeden krok Zpět.
