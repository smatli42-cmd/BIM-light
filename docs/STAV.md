# BIM-light – teď a dál

Jedna obrazovka. Aktualizuje **koordinátor jednou denně**; pracovní sessions sem nepíšou (historie je v `git log`
a v popisech PR, rozhodnutí oblastí v `docs/STAV-<oblast>.md`). Stav do 2026-12-09 včetně Hotovo, Otevřené
a Chybělo: `docs/archiv/STAV-do-2026-12-09.md`. Poslední změna: 2026-12-24.

## Teď

- **Nový postup práce (2026-12-09, `docs/vyzkum-postup-ai.md`, krok 1–5):** tři stupně úkolů, 2–3 sessions
  souběžně, limit „nejvýš 2 věci čekají na schválení“ (`docs/pracovni-postup.md`). Běží: A pravidla (hotovo),
  B CI, PR a přepínače `?flags=`, C testy vlastností, scény po souborech a měření lead time.
- **Zapnuto natrvalo 23. 12. 2026 (schváleno týž den):** terén T1a (`docs/STAV-teren.md`, formát 153), Editor typů
  schodišť a vikýřů (`docs/editor-typu-schodiste.md`, formát 154), základy Z1 (`docs/STAV-zaklady.md`, formát 155).
  Vrstvy stěny vikýře jdou týž den zevnitř ven jako u ostatních stěn (`docs/editor-typu-schodiste.md`).
- **Zapnuto natrvalo v noci na 24. 12. 2026 (schváleno 23. 12.):** základy – editor typů, výkaz a kontroly
  (formát 156), situace S1 (formát 157), schodiště, zábradlí a krov po stylech NZ5 (formát 158).
- **Velká revize 24. 12. 2026 hotová** (`docs/revize/2026-12-24-*.md`): nábytek, výkresy a stavba, rozhraní, data a AI,
  schodiště, základy, terén, situace. Zátěžová zkouška `tools/zatez.mjs`, krátká běží v CI. Rozhodnutí z revize
  (41 bodů) nechal uživatel na koordinátorovi, 37 je v `main`; body 6–9 (`nahledy/revize-kresba`) koordinátor
  prohlédl a slučují se.
- **Běží od 24. 12. 2026 odpoledne:** sloučení bodů 6–9 (`auto/revize-kresba`), složitější 3D tvary přes AI
  (`nahledy/tvary-3d-2`), situace S2 (schválena a sloučena, formát 161), export základů, terénu a polohy do IFC
  (`auto/ifc-zaklady-teren`).
- Web: https://smatli42-cmd.github.io/BIM-light/ (z `main`), CI ~5 min.

## Další krok (fronta, pořadí určuje uživatel s koordinátorem)

0. **Po běžících pracích:** základy Z2 (patky a deska), terén T1b a T1c, rychlost skrytých čar 3D pohledu na výkrese
   (RD-43), výškové pásy a zakončení vrstev stěny.
1. **Deska sleduje stěny** – DS1a, DS1b, DS2 hotové (`docs/STAV-desky.md`). K rozhodnutí: automatické
   prodloužení stěny k nosné desce; vazba střechy na obrys budovy.
2. **Dělení ploch D2 a D3** (`docs/navrh-deleni-ploch.md`, schváleno): šikmé čáry, výběr a mazání čáry,
   přichycení na spáry; podlaha a strop.
3. **Schodiště (nové pojetí)** – K0–K6, MS1 hotové; další etapa na pokyn (`docs/navrh-schodiste-ai-2-rozhodnuti.md`
   část 4); MS2, MS3 na pokyn. Most naživo M3 (zkouška se skutečnou AI) na pokyn.
4. **Nastavení zobrazení** – NZ1, NZ2, SP1–SP4 hotové; NZ5 zapnuto 24. 12.; dál podle `docs/STAV-zobrazeni.md`.
5. **Elektro krok 2** (`docs/STAV-elektro.md`, „Další krok“).

## Čeká na uživatele

- Body „Rozhodl Code (k potvrzení)“: `docs/STAV-rozhodnuti.md` a STAV oblastí (seznam v archivu, část „Čeká
  na rozhodnutí uživatele“).
- Pozastaveno: vikýř etapy 2–4 (`docs/STAV-vikyr.md`), formulář pravidel kresby oken, stará řada schodiště S.
- Nábytek na míru – rozbor k rozhodnutí (`docs/navrh-nabytek-na-miru.md`).

## Otevřené

Nad 40 KB je sedm dokumentů, nejvíc `docs/fronta-nalezu-2.md` a `docs/STAV-zobrazeni.md`; návrh: hotové etapy a vyřešené nálezy do `docs/archiv/`
(dělí jen uživatel).

Nálezy: `docs/fronta-nalezu.md`, `docs/fronta-nalezu-2.md`; připomínky: `docs/fronta-pripominek.md`. Otevřené
body oblastí jsou v části „Otevřené“ jednotlivých `docs/STAV-<oblast>.md` a v archivu.
