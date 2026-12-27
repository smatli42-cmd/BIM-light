---
id: 3d-na-vykrese
nazev: 3D pohled na výkrese
oddil: Anotace a pohledy
poradi: 7
nastroje: []
skupiny: []
---
**3D pohled na výkrese** je čárová kresba domu nebo skříně z libovolného směru: obrys silnější, vnitřní hrany slabší,
co je schované, se nekreslí. Je to živý odkaz jako u půdorysu a řezu – změníš model, změní se i výkres. Kresba je
vektorová (Revit *3D view* na listu, Archicad *3D dokument*). Vyzkoušej
[ukázku](ukazka:3d-na-vykrese): výkres „3D pohledy domu“ v Obsahu › Výkresy.

## Jak na to

1. Otevři 3D pohled (Obsah › Projekt › 3D) a natoč ho myší, nebo vyber hotový směr v liště: **Směr** › čtyři
   axonometrie z rohů, zepředu, zezadu, z boků, shora.
2. Stiskni **Uložit pohled kamery** (ikona fotoaparátu). Pohled si zapamatuje natočení, přiblížení i projekci.
   Další otáčení ho nezmění – *Směr › Zpět na uloženou kameru* se k němu vrátí, stejně jako nové otevření pohledu.
3. V **Organizátoru** přetáhni pohled ze sloupce *Projekt › 3D pohledy* na výkres. Dá se zařadit i do sloupce
   *Pohledy*; tam se objeví sám, jakmile mu uložíš kameru.

Víc směrů jednoho domu = víc pohledů: *Směr › Uložit jako nový pohled* (nebo **+** ▸ *Nový pohled z okna* v Obsahu ›
Pohledy, když pracuješ ve 3D okně) založí 3D pohled s kamerou, jak je právě v okně, a vezme i zapnutý řez, ořez a skryté prvky.

## Velikost

- **Axonometrie** má měřítko (1:100, 1:50…), nastavíš ho v panelu kresby na výkrese a titulek ho uvádí.
- **Perspektiva** měřítko nemá, protože bližší věci jsou větší. Zadává se **Šířka mm** – šířka obrazu na papíře –
  a titulek místo měřítka řekne „perspektiva“.

Měřítko i šířka patří pohledu, platí tedy na všech výkresech.

## Jak kresba vypadá

- Řídí se **režimem 3D pohledu**: *Skryté hrany* a *Bílý model* jsou čáry na bílé, *Materiály* přidají jednobarevné
  plochy. Režim *Skica* a *Čárový* výkres neumí a nakreslí je jako *Skryté hrany*; stíny, šrafy a spáry povrchů
  vynechá. Panel kresby to napíše.
- **Řez a ořez** platí i na výkrese. Na rozdíl od 3D okna mají řezné plochy výplň podle materiálu a silný obrys
  jako v řezu. Šikmá rovina řezu se na výkrese nekreslí.
- Ukazuje totéž co 3D okno: podlaží, vrstvy, fáze rekonstrukce, pravidla a skryté prvky.
- Složitý dům se počítá pár sekund. Mezitím je na výkrese poslední hotová kresba se štítkem *Kresba 3D pohledu se
  počítá…* a dá se dál pracovat.

## Skříň na výkres

Nejrychlejší je zaškrtnout 3D ve [výkresu kusu](napoveda:vykres-kusu). Vlastní pohled založíš ručně:
Vyber skříň, stiskni **F4** (Zobrazit výběr ve 3D), natoč ji a dej *Směr › Uložit jako nový pohled*. Zaškrtnuté
*Směr › Skříně s otevřenými dvířky* ukáže vnitřek po dílcích. Pohled pak přetáhni z Organizátoru na výkres.

## Pro AI

`view3d.create` (i s kamerou, jen vybrané prvky `elementIds`, `openCabinets`), `view3d.setCamera` (hotový směr
`direction`, nebo poloha a cíl v mm), `view3d.setScale` (`scale`, u perspektivy `paperWidth`),
`view3d.setOpenCabinets`; na výkres `sheet.place` se zdrojem `{ kind: "view3d", id }`. Obrázek kresby vrátí
dotaz `drawing.render` s `viewId` 3D pohledu, kameru ukáže `view3d.list`.

## Související

[Výkresy a Organizátor](napoveda:vykresy) · [Řez ve 3D](napoveda:rez-ve-3d)
