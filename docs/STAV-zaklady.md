# Stav – základy

Návrh `docs/navrh-zaklady.md` a maketa `docs/maketa-zaklady.md` (schváleno uživatelem 2026-12-23, ztracené bednění
je součást pasu). Přepínač `zaklady`, ukázky `zaklady-dum` (před založením) a `zaklady` (založený dům s řezem).

## Hotovo

### Z1, kroky 1a a 1b – pasy pod stěnami (2026-12-23)

- **Data** (formát +1): `footings` (základ, dnes jen pas) a `footingTypes` (části po výšce: monolit, ztracené bednění,
  další stupeň), vztah `foundation` základ → stěna. Ruční hodnoty zvlášť v `manual`.
- **Jeden výpočet** `footing/foundation.ts`: tělesa pasů po výškách z napojení stěn. Berou z něj půdorys, řez, 3D,
  objemy i výkop. Pořadí přepočtu: stěny → napojení → deska → základy; pas stěnou nehýbe.
- **Příkazy** `foundation.createUnderWalls`, `footing.create / update / setType / resetManual / delete`,
  `footingType.*`, `view.create kind: 'foundation'`; **dotazy** `foundation.list / outline / excavation`.
- **Rozhraní:** nástroj Základy (Pas), okno Založit pod stěnami, info box pasu, půdorys základů (Obsah, okno, výkres,
  PDF), 3D *Jen základy* se součty.
- **Kontrola rozdílu (2026-12-23):** tři chyby a čtyři rizika opravené, testy `footing/revize.test.ts` (kóty zaniklých
  pasů, schránka, dvojí stěna, strop v podlaží, osamostatnění, vrstva; náhled při pohybu myši se nepočítá znovu).
- **Testy:** `footing/footing.test.ts`, `footing/drawing.test.ts`, `ai/scenario-zaklady.test.ts`,
  `apps/web/e2e/zaklady.spec.ts`.

## Zbývá

- **1c, 1d** karta Základy v Editoru typů, výkaz a kontroly (příklad 8).
- **Z2** patky, funkce desky základová, ořez štěrku u líce pasu, volná čára, tažení hran a konců.
- **Z3** prostupy a automatické popisky, **Z4** odskoky a zkosený profil.

## Rozhodl Code (k potvrzení)

**Data a výpočet**

1. Rohy a T pasů počítá stejný mechanismus jako u stěn; styk vypnutý u stěny („nespojovat“) platí i pro pas.
2. Beton jednoho pasu je jeho díl po pokos v rohu. Součet je ze sloučeného obrysu, průnik se nepočítá dvakrát.
3. Hlubší pas jde pod mělčí až na jeho vnější líc.
4. Odsazení osy je kladně k vnější straně stěny. Posun samotného pasu mění jen odsazení; otočit sám nejde.
   Kopie pasu bez stěny (i do jiného projektu) je samostatný pas; osa a vnější strana mu zůstanou, takže se nepohne.
5. „Pod upraveným terénem“ se měří od kót terénu v půdorysu, bez nich od −0,300. Až bude v projektu terén, převezme se
   z něj.
6. Beton pasů platí 14,78 m³ (29,55 m² × 0,5 m). V maketě T1 bylo 14,74 po odečtu prostupu, který přijde v Z3.
7. Výchozí typ se betonuje do bednění, výkop tedy má pracovní prostor 600 mm (maketa N3). Maketa E2 má „do výkopu“.
8. Knihovna Z1: pas 600 se ztraceným bedněním, pas 400 bez nadezdívky, stupňovitý pas 800.
9. Nosná deska už v projektu: okno novou nezakládá. Bez desky je horní líc spodek stěny. Neuzavřený obvod: pasy
   vzniknou, deska ne, a příkaz to řekne. Strop vedený v tomtéž podlaží (horní líc nad podlahou) se za desku pod domem
   nepočítá.
10. Stěna stojící na jiné nosné stěně a příčky jsou v okně „ostatní“ (odškrtnuté). Světová strana je podle toho, na kterou
    stranu je venku; sever je nahoře.

**Kresba**

11. Půdorys základů je druh pohledu „Základy“ ve stylu Projekt. Založí ho první základ ve stejném kroku Zpět. Kreslí jen
    základy, kóty na nich a značky řezů; 2D kresba a texty tam zatím nejsou.
12. Základ za rovinou řezu a v pohledu na fasádu se nekreslí (je v zemi); v řezu jde zapnout položkou stylu
    „Základ – za rovinou řezu“.
13. Obrys pasu v řezu je perem 0,70 jako v půdorysu základů, deska zůstává 0,50.
14. Materiál „Ztracené bednění“ je v kategorii Zdivo; bez přepínače se v knihovně nenabízí. Skupina vrstev Základy
    přijde do projektu až s prvním základem, projekt bez základů se nezmění.

**Rozhraní**

15. Osa, odsazení a přesah z info boxu nástroje se do pasu zapíšou jako ruční hodnota, jen když se liší od typu; přesah
    jen u volných konců. Platí i pro okno Založit pod stěnami.
16. Po založení z okna se otevře půdorys základů, protože v 1.NP by nebylo nic vidět. Půdorys se při otevření
    okna posune vedle něj, ať je dům vidět celý.
17. *Jen základy* ve 3D je dočasná izolace pasů a nosné desky (jako F4), neukládá se nic navíc.
18. V info boxu nejsou věci z makety, které zatím nejdou: volná čára, odskoky, „Upravit v editoru typů…“, patky, úchyty.
    Záložka Typ ukazuje části pasu jen ke čtení.
19. Dvě ukázkové scény; ukázkový dům se nezměnil.
20. Základ není členem skupiny: jde za svou stěnou i ve skupině, kopie skupiny ale základy nenese. Typy základů se
    přebírají z jiného projektu jako ostatní typy. Skupina Základy v Nastavení zobrazení je jen se zapnutým přepínačem.
