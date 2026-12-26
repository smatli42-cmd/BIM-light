---
id: stoly
nazev: Stůl na míru a doplňky desky
oddil: Prvky stavby
poradi: 45
nastroje: []
skupiny: []
---
**Stůl na míru** je atyp nábytku druhu *stůl*: **deska** (obdélník nebo kruh, LTD dub 25 mm s ABS hranou) a
**podnož** z profilu – rám z jeklu (4 nohy a luby pod deskou), 4 nohy nebo centrální noha (trubka a patka
z obrysu).

Vyzkoušej ve scéně [Stoly na míru](ukazka:atyp-stoly): pracovní stůl 1 600 × 800 s rámem z jeklu 40 × 40,
průchodkou, blokem zásuvek a zásuvkou pod deskou a kulatý stůl ø 1 200 s centrální nohou.

- **Vložení** – Nábytek › Stoly › šablona (kancelářský, jídelní, kulatý, konferenční). Stůl se vloží do
  počátku podlaží a otevře se editor.
- **Nový panel** (`?flags=nabytek-menu`) má tvar desky, podnož i profil jako obrázky: [Panel Přidat a Nastavit](napoveda:nabytek-panel).
- **Panel Stůl** – tvar desky, šířka (u kruhu průměr), hloubka, výška, druh podnože a **profil podnože**
  (Jekl 40 × 40, Jekl 60 × 30, Trubka ø 80). Změna profilu platí pro celou podnož.
- **Tvar desky** – kromě obdélníku a kruhu i zaoblené rohy, ovál a vlastní obrys (*Upravit obrys* v Editoru 2D nebo AI:
  `cabinet.setTable` se `shape` rounded, oval, contour). Tvar zůstane i po změně šířky, hloubky a tloušťky; nohy se
  přisunou, aby nečněly ven. Stoly T1–T3 ve scéně [Lavice a pult](ukazka:lavice-pult).
- **Vlastní podnož** – za vestavěnými druhy jsou dlaždice vzorů knihovny (*Rám X*, *Rám lichoběžník*) a podnoží, které
  sis vymodeloval jako [předmět](napoveda:predmety) (*Slouží jako: podnož stolu*). Podnož převezme šířku, hloubku a výšku
  stolu a změní se s ním; *Počet podnoží* ji dá jednou pod celou desku, nebo dvakrát na konce. Má-li podnož pevnou
  výšku, srovná se podle ní stůl. Vyzkoušej ve scéně [Vlastní díly nábytku](ukazka:vlastni-dily).
- **Tah hrany desky** mění velikost stolu, podnož jde s ní (nohy 50 mm od hrany). Jednotlivě
  upravená nebo přidaná noha zůstane, smazaná se znovu nevytvoří. Jak nohy vybrat, posunout a přidat:
  [Panel Přidat a Nastavit](napoveda:nabytek-panel).
- **Doplňky desky** – průchodka kabelů ø 60, výklopný blok zásuvek 3× 230 V + 2× USB, zásuvka pod deskou
  500 × 400 a kabelový žlab. Tlačítko „+ …“ a klik do desky v půdorysu; × doplněk odebere. Doplněk je
  **předmět** uložený na desce: jde vybrat, posunout i otočit v půdorysu modelu a posun stolu ho vezme
  s sebou. Průchodka a blok zásuvek udělají v desce výřez, zásuvka a žlab visí pod deskou.
- **Výřez u hrany** – průchodka nebo blok, jehož výřez by přesáhl hranu desky, se nevloží (hláška). Zmenší-li
  se stůl tak, že by výřez vyšel mimo desku, doplněk zůstane volně na místě a výřez zmizí (hláška).
- **Výpis** – deska, nohy a luby s profilem, délkou a počtem (stejné kusy v jednom řádku); doplňky jsou
  v kování. Výkres atypu (pohled, bok, půdorys) jako u skříně.
- AI: `cabinet.createTable`, `cabinet.setTable` (odsazení nohou `inset` od konců a `insetSide` od boků, vlastní podnož `basePart`,
  seznam `cabinet.partTemplates`), nohy a luby `cabinet.setTableLeg`, `cabinet.addTableLeg`, `cabinet.deleteProfilePart`; doplněk `item.place` (template grommet / powerBlock /
  deskDrawer / cableTray, mount `{ kind: "face", host: { board: [stůl, deska] }, u, v }`), `item.update`,
  `item.delete`; dotazy `cabinet.table` (items = doplňky na desce) a `item.list` (cutouts).

## Související

[Nábytek na míru (skříň)](napoveda:nabytek) · [Předměty](napoveda:predmety) · [Nábytkové sestavy](napoveda:sestavy)
