---
id: typy-car
nazev: Typy čar
oddil: Anotace a pohledy
poradi: 30
skupiny: []
---
Typ čáry říká, jak je čára přerušovaná: **plná**, **čárkovaná**, **čerchovaná** (čárka – tečka),
**dvojčerchovaná**, **tečkovaná** a další podle normy **ISO 128-20** a **ČSN 01 3420**. Tloušťku čáry dává
pero, typ čáry jen vzor čárek a mezer.

## Co to je

Každý typ má vzor **v milimetrech na papíře** (čárka 6 mm, mezera 1,5 mm, dlouhá čárka 12 mm, tečka
0,5 mm). Na vytištěném výkresu jsou proto čárky v každém měřítku stejně dlouhé: v 1:50 jsou v modelu
4× kratší než v 1:200. Na obrazovce se čárky zvětšují s přiblížením, stejně jako texty a šrafy.
Čára vždy **začíná a končí čárkou** – vzor se mírně natáhne nebo zkrátí podle délky čáry; velmi krátká
čára se kreslí plně.

## Které typy jsou k dispozici

- **plná** – obrysy, viditelné hrany, kóty;
- **čárkovaná** (i krátká, dlouhá a řídká) – skryté hrany pod rovinou řezu, bourání;
- **čerchovaná** (i krátká a s čárkou) – osy, stopa roviny řezu (tenká, konce tlustě);
- **dvojčerchovaná** (dvě tečky) – všechny konstrukce nad rovinou řezu, hranice pozemku, obrysy přilehlých částí;
- **tečkovaná** – části před rovinou řezu, pomocné čáry.

Program sám používá dvojčerchovanou pro **všechno nad rovinou řezu** (u všech prvků, ve všech výkresech; rozhodnutí
uživatele 2026-12-06), pro osy a stopu řezu čerchovanou (jedna tečka), čárkovanou pro skryté hrany pod řezem a bourání. Vyzkoušej ve scéně
`?ukazka=cara-nad-rezem` (rozdíl jedné a dvou teček vidíš u osy trámu a u otvoru ve stropě). Pero a typ těchto
čar jde změnit v okně [Nastavení zobrazení](napoveda:nastaveni-zobrazeni), skupina *Významy čar* – pro celý
projekt nebo jen pro jeden styl.

## Jak na to

1. Nakresli 2D čáru (Čára, Řetězová čára, Oblouk…) nebo klikni na hotovou.
2. V info boxu vyber **Typ čáry** ze seznamu; vedle je náhled vzoru, u položky v seznamu číslo typu ISO.
3. Přepni měřítko dole – čárky na papíře zůstanou stejné.

Pro AI: dotaz `lineType.list` vrátí knihovnu se vzory a použitím, typ se nastaví v `draft.create`
nebo `draft.update` (`lineType`). Vyzkoušej v ukázce [typy čar](ukazka:typy-car).

## Související

[2D kresba](napoveda:kresba-2d) · [Rovina řezu](napoveda:rovina-rezu) ·
[Nastavení zobrazení](napoveda:nastaveni-zobrazeni)
