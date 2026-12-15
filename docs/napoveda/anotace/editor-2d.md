---
id: editor-2d
nazev: Editor 2D a symboly (bloky)
oddil: Anotace a pohledy
poradi: 22
nastroje: [blockFromSelection]
skupiny: []
---
**Editor 2D** je okno přes celou pracovní plochu, ve kterém kreslíš **symboly** – 2D bloky s **bodem
vložení** (umyvadlo, šipka severu, značka). Kreslí se stejnými nástroji jako [2D kresba](napoveda:kresba-2d)
v půdorysu a na výkrese, včetně [úprav](napoveda:upravy-2d) (Zaoblit, Odsadit…). Zatím za přepínačem
`?flags=ed2` (úpravy navíc `ed1`). Zkus [scénu Editoru 2D](ukazka:ed2).

## Jak na to

- **Otevřít:** panel vpravo › **Knihovna 2D** › **Nový symbol**, nebo u symbolu **Upravit** (dvojklik).
- **Kresli tak, jak to bude na výkrese:** v info boxu vybereš **tloušťku v mm** (náhled vedle) a **barvu**
  z palety. Tak čára vypadá v Editoru 2D, v půdorysu i na výkrese. Styl pohledu ji smí přepsat (pravidlo
  „vše šedě“) a grafika řekne proč. **Podle stylu** (na konci seznamu) = tloušťka z kategorie Kresba 2D.
- **Bod vložení** ⊕: klik (přichytí se na konce a středy), nebo na příkazovém řádku `B` Enter a `x;y`
  Enter. Je to i úchop „bod vložení“ – **kóta od bodu vložení** k rohu se dá přepsat (dvojklik na číslo)
  a roh se posune.
- **Příkazový řádek** pod plátnem: napiš zkratku jako v AutoCADu a Enter (nebo mezerník) – `L` čára,
  `PL` řetězová čára, `C` kružnice, `REC` obdélník, `H` šrafa, `T` text, `O` odsadit, `F` zaoblit,
  `CHA` zkosit, `BR` rozdělit, `J` spojit, `X` rozložit, `RO` otočit, `SC` měřítko, `S` protáhnout,
  `AR` pole, `MA` kopírovat vlastnosti, `DI` měřit, `E` smazat, `U` zpět, `Z` celé. Prázdný Enter
  zopakuje poslední příkaz. Volby nástroje (např. **B** bodem) jsou ve výzvě a dají se kliknout.
- **F-klávesy:** F3 úchop objektů (body čar), F7 zobrazení rastru, F8 ortho, F9 krok rastru (kurzor po uzlech
  rastru), F10 polární úhly, F11 vodítka – platí i v půdorysu a jsou vidět ve stavové liště. Rastr kurzor
  přitahuje jen s F9.
- **Zvýraznění pod kurzorem:** čára pod kurzorem se zvýrazní, ještě než klikneš – je vidět, co se vybere.
  Tlačítka jsou i ve spodní liště okna spolu se **Skutečnou tloušťkou čar** (vypnutá = vlasové čáry).
- **Zoom** kolečkem od celku 8 m kresby až po detail 1 mm, prostřední tlačítko posouvá, Home = celé.
- **Hotovo** uloží úpravy jedním krokem Zpět, **Zahodit** vrátí symbol do stavu při otevření okna.

## Typický postup

1. Knihovna 2D › Nový symbol, nakresli obrys umyvadla obdélníkem, mísu kružnicí.
2. `B` Enter, klikni střed zadní hrany – tam bude symbol sedět u stěny.
3. V půdorysu nakreslenou recepci vyber › info box › **Vytvořit blok z výběru** › klikni bod vložení:
   vznikne symbol v Knihovně 2D, kresba v půdorysu zůstane (vkládání symbolů přijde později).

## Příkazy

<!-- generuje: prikazy Editor 2D -->
