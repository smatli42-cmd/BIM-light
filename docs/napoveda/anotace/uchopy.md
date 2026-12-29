---
id: uchopy
nazev: Úchopy objektů F3 a Přesunout / Kopírovat / Zrcadlit výběr
oddil: Anotace a pohledy
poradi: 24
nastroje: [move, copy, mirror]
skupiny: []
---
**Úchopy objektů** (F3, v AutoCADu OSNAP) jsou body prvků, ke kterým se kurzor při kreslení přichytí –
koncový bod, střed, průsečík… Které druhy se nabízejí, si nastavíš jednou pro celý program: v půdorysu,
v řezu, na výkrese, v razítku i v [Editoru 2D](napoveda:editor-2d). Nastavení se pamatuje v tvém prohlížeči,
do souboru projektu se neukládá. Zkus [scénu úchopů](ukazka:osnap).

## Nastavení úchopů

- Ve spodní liště je u tlačítka **Přichytávání** šipka **▾** (v Editoru 2D u **F3**) – v nabídce je seznam druhů se značkou, jakou kreslí CAD programy:
  **Koncový bod** □, **Střed** △, **Střed kružnice / oblouku** ○, **Kvadrant** ◇, **Průsečík** ×,
  **Prodloužení** (tečkovaná čára za koncem), **Kolmo** ⊥, **Tečna**, **Nejbližší** (bod na čáře, líc stěny),
  **Bod vložení** (text, blok), **Uzel** (úchyt vybraného prvku). Zaškrtnutím druh zapneš nebo vypneš.
- **Vybrat vše** / **Zrušit vše** pod seznamem. Pravý klik na tlačítko otevře totéž (zkratka navíc).
- **F3** sám zapíná a vypíná úchopy celé; nastavený seznam zůstane. **Alt** podržený přichytávání dočasně vypne.
- Výchozí jsou zapnuté všechny druhy kromě Prodloužení (tak se kreslilo dosud).

## Úchop jen pro jeden bod

Když nástroj čeká na bod, napiš do příkazového řádku Editoru 2D zkratku jako v AutoCADu a Enter: `END` koncový
bod, `MID` střed, `CEN` střed kružnice, `QUA` kvadrant, `INT` průsečík, `EXT` prodloužení, `PER` kolmo,
`TAN` tečna, `NEA` nejbližší, `INS` bod vložení, `NOD` uzel. Platí jen pro příští klik (i když je F3 vypnutý),
pak se vrátí nastavení. Bez rozkresleného nástroje `TAN` dál spustí tečnu ke dvěma kružnicím.

## Přesunout / Kopírovat / Zrcadlit vše vybrané

V liště nahoře je jedno **Přesunout**, **Kopírovat** a **Zrcadlit** pro všechno vybrané – stěny, prvky
i [2D kresbu](napoveda:kresba-2d) najednou (jako v AutoCADu a Revitu). Vyber stěnu i čáru, klikni Přesunout,
základní bod a cíl: pohne se obojím a **Zpět** to vrátí jedním krokem. Zrcadlit nechá originál, Shift+klik
ho nahradí. V řezu, na výkrese a v Editoru 2D jsou tytéž nástroje; v Editoru 2D mají zkratky `M`, `CO`, `MI`.

## Pro AI

Úchopy nastaví nástroj mostu `app_osnap` (celá sada, přidat / ubrat, vše / nic), stejně jako seznam v nabídce.
Přesun, kopii a zrcadlení smíšeného výběru dělají příkazy `selection.move`, `selection.copy`
a `selection.transform` (jeden krok Zpět).
