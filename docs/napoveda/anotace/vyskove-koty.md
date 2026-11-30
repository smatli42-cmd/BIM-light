---
id: vyskove-koty
nazev: Výškové kóty v řezu
oddil: Anotace a pohledy
poradi: 5
nastroje: [levelDim]
skupiny: []
---
**Výšková kóta** ukazuje výšku hrany nad ±0,000 v metrech na 3 desetinná místa, vždy se znaménkem
(*+7,951*, *−0,150*, *±0,000*). Hodnota se počítá z modelu – po změně výšky prvku nebo skladby se sama
přepočítá. V řezu má dva tvary značky:

- **Praporek** (ČSN 01 3420) – trojúhelník hrotem na úrovni, text nad ním. Výchozí, pro řezy a pohledy.
- **Šipka s odkazovou čarou** – otevřená šipka (dvě čárky do „V“) hrotem na hraně, z hrotu svislá čára
  a vodorovné rameno, hodnota nad ramenem. Pro **detaily a skladby**, hlavně vodorovné vrstvy střech
  a podlah, kde praporek nemá místo.

## Jak na to

1. V okně řezu zvol nástroj **Výšková kóta**. V info boxu nástroje vyber **Tvar v řezu** (praporek / šipka).
2. Klikni na hranu prvku, na úroveň podlaží nebo na **hranici vrstev skladby** desky či střechy –
   čárkovaná čára ukáže, co se chytí. Klik do plochy prvku vezme jeho bližší líc.
3. Kóta je hned vložená. **Esc** ukončí nástroj.

## Úpravy

- **Tažení šipky** – hrot zůstane na hraně, táhne se **rameno s hodnotou**: nahoru / dolů mění výšku lomu,
  přes hrot doleva / doprava přehodí stranu ramene. Myš pod hranou = šipka zespodu (hrotem nahoru).
- **Tažení praporku** ho posune po hraně; myš pod hranou = praporek pod hranou.
- V info boxu kóty: **Tvar v řezu**, **Strana ramene**, absolutní kóta (m n. m. Bpv), zámek. **Del** smaže.
- Zamčenou kótu nejde posunout ani změnit, smazat jde.

## Typický postup – detail skladby střechy

Otevři řez detailu (měřítko 1:20), nástroj Výšková kóta, tvar **šipka**, klik na horní líc skladby – vznikne
kóta jako *+7,951* nad ramenem. Další šipky dej na rozhraní vrstev (např. EPS / ŽB) a rameno táhni tak,
aby se texty nepřekrývaly. Vyzkoušej v ukázce [Výšková kóta šipkou](ukazka:vyskova-sipka).

## Pro AI

`levelDim.create` s `marker: "arrow"` (volitelně `rise` v mm papíru a `side`), cíle včetně hranic vrstev
(`ref: { kind: "layer", elementId, boundary }`, 0 = horní líc) vrací dotaz `levelDim.targets`.
