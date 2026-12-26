# Ostění – návaznost vrstev (etapa O1)

Zadání: `docs/navrh-nastaveni-zobrazeni.md` (stavební detaily, etapa O1, rozhodnutí 14). Scéna `?ukazka=osteni`;
stav 2026-12-25. O1 schváleno uživatelem 26. 12. 2026.

## Co fungovalo před O1

| Místo | Co uměl program | Co chybělo |
|---|---|---|
| Půdorys | pravoúhlé okno s rovným ostěním: omítka k rámu, zateplení přes rám (30 mm, typ i kus), pruh v ostění u zapuštěného rámu; typ stěny „Povrch zahne do otvoru“ | tvarované otvory, ozub, šikmé ostění, bezrámové okno |
| Řez a 3D | jen přetažení zateplení přes rám | omítka v ostění, pruh zateplení v řezu; oblouk v řezu byl schodovitý |
| Pohled | otvor ve fasádě = stavební otvor | ostění se neprojevilo vůbec |
| Výkazy | povrchy místností: ostění do poloviny stěny, jen pravoúhlý otvor | hloubka k rámu, oblouk, plochy u okna |
| IFC | otvor vždy kvádr, stěna bez vrstev | tvar otvoru, omítka a zateplení v ostění |

Zůstalo beze změny: přetažení přes rám a jeho přepis u kusu, volba typu stěny pro povrchy, druhy ostění.

## Jak je to teď

Jeden výpočet (`packages/core/src/reveal/`) dá pro otvor vrstvy v ostění, jejich tloušťku a hloubku k rámu; čtou ho
půdorys, řez, pohled, 3D, IFC, povrchy místností, výkaz oken a dotaz `opening.reveal`.

- **Vrstva stěny** `reveal`: auto / zalomit / nezalamovat (`wallType.updateLayer`).
- **Typ okna a dveří** `revealWrap.exterior / interior` (podle stěny / nezalamovat), `insulationOverlap`,
  `insulationReveal` (`windowType.update`); přepis kusu `opening.setReveal`.
- **Styl pohledu:** položky `window.revealFinish`, `window.revealInsulation` a totéž `door.*`.

## Rozhodl Code (k potvrzení)

1. **Auto:** povrch u líce a zateplení na vnější straně ano; jádro a vnitřní izolace ne (v praxi se vnitřní izolace do
   ostění dává jen u sanací, zapne se ručně). „Nezalamovat“ u okna platí pro celou stranu včetně zateplení.
2. „Povrch zahne do otvoru“ u typu stěny mění jen povrchy s nastavením auto; zateplení ne (jako dosud). Příznak
   vrstvy „ano“ / „ne“ má přednost.
3. **Tloušťka zateplení v ostění:** větší z hodnot „přes rám“ a „v ostění“, jen když je rám hlouběji než zateplení;
   výchozí 0 = stejná jako přes rám, takže dosavadní kresba zůstala.
4. **Prázdný otvor** nemá stranu okna: zateplení se zalomí jen s příznakem vrstvy „ano“, 30 mm do poloviny
   stěny. Bezrámové okno zateplení v ostění nemá (stěna kryje rám).
5. **Spodní hrana:** omítka se zalomí jen tam, kde není parapetní deska nebo plech, u dveří ne; zateplení dole
   nikdy (je pod parapetem). Kulaté okno má vrstvy po celém obvodu.
6. **Plochy ve výkazu oken** se měří po hraně stavebního otvoru od líce stěny k rámu, i s ramenem ozubu, oblouk po
   24 dílcích. **Povrchy místností** se měří na hotovém líci omítky. Které otvory se počítají, dál řídí
   pravidlo ostění ve výkazu místností (výchozí jen otvory nad 4 m²).
7. **Obklad v oblouku** se klade po dílcích s vlastním spárořezem, nenavazuje na spáry stěny. Do zón (např. obklad do
   1 500) se dílky dělí jako rovné ostění.
8. **Pásy stěny:** poloha okna se měří od pásu ve výšce 1 m (jako dosud); vrstvy v ostění bere každá výška ze svého
   pásu.
9. **Styl pohledu:** skrytá vrstva v kresbě končí na hraně otvoru. Pero, barva a typ čáry se mění jen u čar
   materiálu uvnitř stavebního otvoru, v půdorysu a řezu; v pohledu jde položka jen skrýt. Společnou hranu omítky
   a zateplení kreslí omítka.
10. **IFC:** omítka a zateplení v ostění jsou samostatné `IfcCovering` navázané na stěnu; otvor má skutečný tvar.
11. **Zlaté snímky:** jeden výpočet pro všechny výkresy znamená, že i běžné okno má v řezu omítku a zateplení v
    nadpraží a v pohledu menší otvor o přetažení. Půdorysy běžných oken se nezměnily.

## Zateplení nahoře zvlášť (připomínka uživatele 2026-12-25)

„U zateplení přes rám by mělo mít nastavení i nahoře přes rám okna, ne jenom na stranách.“

| Co má vyjít | Test |
|---|---|
| přes rám i v ostění: na stranách a nahoře, nahoře výchozí jako na stranách, smí být 0 | `reveal/reveal-top.test.ts` |
| typ i jeden kus s návratem na typ, příkazy a dotaz `opening.reveal` | tamtéž, `ai/scenario-osteni.test.ts` |
| řez, pohled, 3D, IFC a výkaz ano, půdorys beze změny; bezrámové okno beze změny | tamtéž, `ifc/src/reveal.test.ts` |
| pole „nahoře“ přepne náhled na řez a míru zvýrazní, „na stranách“ na půdorys | `window-picture.test.ts`, `e2e/osteni.spec.ts` |
| sekce panelu *Ostění a zateplení* se souhrnem a odkazem na typ | `window-panel.test.ts`, `e2e/osteni.spec.ts` |

Data: `insulationOverlapTop`, `insulationRevealTop` u typu i kusu (chybí = strany, u kusu typ); `windowType.update`
(null = jako strany), `opening.setReveal` › `overlapTop`, `insulationTop` (null = podle typu).

Rozhodl Code (k potvrzení):

12. **Oblouk:** půlkruh navazuje na strany tečně, tloušťka proto od paty (míra stran) k vrcholu (horní míra) plynule
    přechází. Nízký oblouk (segment) má se stranou roh, platí v něm horní míra po celém oblouku; šikmé nadpraží se měří
    kolmo k šikmině.
13. **Kulaté okno** má jednu míru po celém obvodu (v praxi stejný límec dokola); pole „nahoře“ se u něj neukazuje.
14. **Ozub:** čelo ozubu obalí zateplení na stranách a nahoře každé svou tloušťkou.
15. **Kus bez vlastní horní míry:** platí horní míra typu; když ji nemá ani typ, míra na stranách včetně přepisu kusu.
16. **Panel:** pole ostění se přestěhovala ze sekce *Tento kus* do vlastní sekce *Ostění a zateplení*; dosavadní
    *Podlaha a ostění* se jmenuje *Podlaha a tvar otvoru*, aby se nepletly.
17. **Výkaz ploch** nepočítá hranu, na které zateplení není (0 nahoře = jen boky).

## Mimo O1

Zárubně (O2), pouzdra (O3), okapnička a lišty v nadpraží, izolace pod parapetem.
