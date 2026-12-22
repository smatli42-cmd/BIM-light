---
id: rez-ve-3d
nazev: Řez ve 3D
oddil: Anotace a pohledy
poradi: 6
nastroje: []
skupiny: []
---
**Řez ve 3D** ořízne 3D pohled rovinou – zůstane část ve směru pohledu, uříznutá část zmizí. Řezné plochy se
ve 3D okně nevyplňují, na [výkrese](napoveda:3d-na-vykrese) ano. Rovina je buď ruční, nebo **rovina řezu projektu** (Řez A, Řez B…) – pak 3D ukáže přesně to, co
výkres řezu, jen prostorově (Revit „Orient to View“, Archicad „Zobrazit ve 3D“).

## Jak na to

1. V liště 3D okna stiskni **Řez** – zapne se svislá rovina podle směru kamery.
2. V rozbalovači vedle vyber:
   - **Svislý podle pohledu** – rovina přes střed modelu kolmo na směr kamery,
   - **Vodorovný (nad podlažím)** – půdorysný řez 1,2 m nad aktivním podlažím,
   - **Řez A, Řez B…** – rovina z čáry řezu (u zalomeného řezu z prvního úseku), kamera se natočí kolmo
     na řez ve směru jeho pohledu.
3. Úchytem roviny ji posuneš; pak už to není řez projektu a rozbalovač ukáže ruční rovinu.
4. Znovu **Řez** ořez vypne. Ctrl+Z vrátí každou změnu.

Pohledy (fasády) v rozbalovači nejsou – rovinou fasády se nic neuřízne. Když čáru řezu v půdorysu posuneš,
rovina ve 3D zůstane, kde byla; vyber řez v rozbalovači znovu.

## Typický postup

Nakresli Řez A přes schodiště, otevři 3D (Obsah ▸ 3D), **Řez ▸ Řez A** a otáčej – vidíš řez prostorově
a zkontroluješ napojení stropu, schodiště a střechy. Vyzkoušej v ukázce [Řez A / Řez B ve 3D](ukazka:rez-3d).

## Pro AI

`view3d.cutBySection` (viewId, sectionId) – stejný výsledek jako volba v rozbalovači; rovinu řezu ukazuje
`section.list` (`cutPlane3d`), který řez je ve 3D použitý, `view3d.list` (`cutSectionId`). Ruční rovina
`view3d.setCutPlane`.
