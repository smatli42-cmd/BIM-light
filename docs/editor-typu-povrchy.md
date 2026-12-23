# Editor typů – Úpravy povrchů, Povrchy, Materiály a Popisky: stav a rozhodnutí

Zadání `docs/maketa-editor-typu-ostatni.md`, oddíly 2.8–2.10 a krok 4 z oddílu 6. **Schváleno
uživatelem 23. 12. 2026, zapnuto natrvalo**, staré formuláře jsou smazané. Ukázka `?ukazka=editor-typu-povrchy`. Formát
dat se nemění.

## Kde co je

- `apps/web/src/ui/type-editor/surface-types/` – okno v kostře `shell/`: `SurfaceShell.tsx` rozcestník záložek,
  `covering-*` úpravy, `look-*` povrchy, `material-*` materiály, `label-kind.tsx` popisky (jen zasazené dnešní díly
  z `ui/label-editor/`), `parts.tsx` společná karta povrchu, seznam použití a nabídky.
- `apps/web/src/ui/surface-picture/` – kresby ve skutečných barvách. Spárořez, posun řad a barvy spár počítají stejné
  funkce jádra jako pro výkres a 3D; šrafu řezu kreslí `ui/layer-picture/` jako u skladeb.
- Nové příkazy: `coveringType.duplicate` s místnostmi, `coveringType.purgeUnused`, `appearance.duplicate`,
  `appearance.purgeUnused`, `material.duplicate` se skladbami (`typeIds`), `material.purgeUnused`.
- Lišta výběru materiálu přes „…“ je `ui/materials/PickBar.tsx`. Pole povrchu v panelu Materiály
  (`ui/materials/AppearanceEditor.tsx`) zůstávají.

## Rozhodl Code (schváleno uživatelem 23. 12. 2026)

1. **Kopie povrchu** jde dát jednomu materiálu nebo jedné úpravě, **kopie materiálu** jedné skladbě: tyhle věci nejde
   vybrat v modelu, vybírají se proto ze seznamu. Kopii úpravy dostanou místnosti vybrané v modelu.
2. **„Vybrat kusy“** u úpravy vybere místnosti. U povrchu a materiálu je místo něj „Ukázat kde“ se seznamem.
3. **Vyčistit nepoužité** je i u úprav, povrchů (jen vlastní, knihovna zůstává) a materiálů (jeden vždy zůstane).
   U popisek není: typ bez popisek může být výchozí a příkaz neexistuje.
4. **Změna druhu** na obklad, dlažbu nebo sokl bez povrchu s dílci dosadí výchozí povrch druhu, stejně jako nový typ.
5. **Zarovnání spárořezu** se ukáže jen u povrchu s dílci; malba nebo vinyl bez dílců nemá co zarovnávat.
6. **Pohled u pole Druh** je *Řez* (snímek makety; její kód měl omylem *Pohled*).
7. **Podlaha, strop a sokl** v maketě nakreslené nejsou: podlaha je místnost shora, strop zespodu se svítidly, sokl pás
   u podlahy se dveřmi. Stejně tak 3D.
8. **Pole podle šrafy:** rozteč čar se přepočítá na měřítko šrafy; u kazet je rastr osová vzdálenost profilů. Povrch bez
   šrafy má v sekci Dílec a spára jen větu, co zvolit.
9. **Velikost výseku** v pohledu Plocha se řídí dílcem, aby jich bylo vidět víc řad; velikost je pod ním napsaná.
10. **Natočený spárořez** má kóty přímo u jednoho dílce, ne na okraji výseku.
11. **Barva** otevře rovnou výběr barvy a ukazuje její kód; maketa má u materiálu slovo „cihlová“.
12. **Materiál** má navíc pole, která maketa nekreslí: pero šrafy, barvy čar a výplně 2D, průhlednost ve 3D, priorita
    spojování (v Kresbě v řezu), poznámka (u tepelných vlastností). Povrch je karta s miniaturou jako u úprav.
13. **Pohled V řezu a Ve skladbě** má materiál modře jako vybraný díl (maketa), skutečné barvy jsou v miniatuře a u pole.
14. **Popisky:** „Náhled na“ je v liště pohledů, počet popisek je odkaz se seznamem výkresů jako dnes. Vzorek pod
    „Tvar“ a ostatní pole jsou beze změny; proto se liší od makety krokovač velikosti a přepínač dlouhého textu.
15. **Nový ▾ u povrchů** má šest základů (jen barva, dlaždice, cihly, prkna, čáry, kazety); celá knihovna je v seznamu.
16. **Sdílená skladba:** kopie materiálu jedné skladbě oddělí typ od ostatních, které skladbu sdílely (dostane vlastní
    kopii, jako „Jen pro tento typ“ u skladeb), takže se u nich nic nezmění.
17. **Úklid materiálů** nechá i ty, které nikde zapsané nejsou, ale program si je najde sám: železobeton překladu,
    sádrokarton obložení střešního okna a dřevo krokví ve vrstvě s izolací.
18. **Kazety** pozná okno podle šrafy kazet u podhledu, knihovních kazet nebo nového povrchu; kovové kazety na fasádě
    mají dál šířku dílce a spáru.

Doplněno při zapnutí: typ otevřený z info boxu nebo právě založený se v seznamu posune do záběru, u všech druhů v novém okně
(staré okno to umělo u popisek a materiálů).
