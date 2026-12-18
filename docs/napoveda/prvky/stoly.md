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
z obrysu). Zatím za přepínačem `?flags=atyp-stoly`.

Vyzkoušej ve scéně [Stoly na míru](ukazka:atyp-stoly): pracovní stůl 1 600 × 800 s rámem z jeklu 40 × 40,
průchodkou, blokem zásuvek a zásuvkou pod deskou a kulatý stůl ø 1 200 s centrální nohou.

- **Vložení** – Nábytek › Stoly › šablona (kancelářský, jídelní, kulatý, konferenční). Stůl se vloží do
  počátku podlaží a otevře se editor.
- **Panel Stůl** – tvar desky, šířka (u kruhu průměr), hloubka, výška, druh podnože a **profil podnože**
  (Jekl 40 × 40, Jekl 60 × 30, Trubka ø 80). Změna profilu platí pro celou podnož.
- **Tah hrany desky** mění velikost stolu, podnož jde s ní (nohy 50 mm od hrany). Ručně posunutá nebo
  upravená noha je **zamčená** a zůstane, smazaná noha se znovu nevytvoří.
- **Doplňky desky** – průchodka kabelů ø 60, výklopný blok zásuvek 3× 230 V + 2× USB, zásuvka pod deskou
  500 × 400 a kabelový žlab. Tlačítko „+ …“ a klik do desky v půdorysu; × doplněk odebere. Průchodka a
  blok zásuvek udělají v desce výřez.
- **Výpis** – deska, nohy a luby s profilem, délkou a počtem (stejné kusy v jednom řádku); doplňky jsou
  v kování. Výkres atypu (pohled, bok, půdorys) jako u skříně.
- AI: `cabinet.createTable`, `cabinet.setTable`, `cabinet.addAccessory` (kind grommet / powerBlock /
  drawer / cableTray, point), `cabinet.updateAccessory`, `cabinet.removeAccessory`; dotaz `cabinet.table`.

## Související

[Nábytek na míru (skříň)](napoveda:nabytek) · [Předměty](napoveda:predmety)
