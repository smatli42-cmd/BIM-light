# BIM-light – teď a dál

Jedna obrazovka. Aktualizuje **koordinátor jednou denně**; pracovní sessions sem nepíšou (historie je v `git log`
a v popisech PR, rozhodnutí oblastí v `docs/STAV-<oblast>.md`). Stav do 2026-12-09 včetně Hotovo, Otevřené
a Chybělo: `docs/archiv/STAV-do-2026-12-09.md`. Poslední změna: 2027-01-02.

## Teď

- **Nový postup práce (2026-12-09, `docs/vyzkum-postup-ai.md`, krok 1–5):** tři stupně úkolů, 2–3 sessions
  souběžně, limit „nejvýš 2 věci čekají na schválení“ (`docs/pracovni-postup.md`). Běží: A pravidla (hotovo),
  B CI, PR a přepínače `?flags=`, C testy vlastností, scény po souborech a měření lead time.
- **Zapnuto natrvalo 23. 12. 2026 (schváleno týž den):** terén T1a (`docs/STAV-teren.md`, formát 153), Editor typů
  schodišť a vikýřů (`docs/editor-typu-schodiste.md`, formát 154), základy Z1 (`docs/STAV-zaklady.md`, formát 155).
  Vrstvy stěny vikýře jdou týž den zevnitř ven jako u ostatních stěn (`docs/editor-typu-schodiste.md`).
- **Zapnuto natrvalo v noci na 24. 12. 2026 (schváleno 23. 12.):** základy – editor typů, výkaz a kontroly
  (formát 156), situace S1 (formát 157), schodiště, zábradlí a krov po stylech NZ5 (formát 158).
- **Velká revize 24. 12. 2026 hotová** (`docs/revize/2026-12-24-*.md`), všech 41 bodů k rozhodnutí je v `main`.
  Zátěžová zkouška `tools/zatez.mjs`, krátká běží v CI.
- **V `main` od 24. 12. 2026 odpoledne a večer:** 3D tvary 2 a křeslo ušák (formát 160), situace S2 s výkresy C.1–C.3
  (formát 161), export základů, terénu a polohy do IFC, rychlejší skryté čáry 3D pohledu na výkrese, v noci
  základy Z2 (formát 162).
- **V `main` od 25. 12. 2026 (schváleno týž den):** terén T1b (formát 163), výškové pásy a zakončení vrstev stěn (164),
  situace S3 sítě a přípojky (165), terén T1c zaměření (166), základy Z3 prostupy a odskoky (167), situace S4 ochrany
  v místě (168), základy Z4 popisky, výkres a detail (169). Opravy: základové pasy bez tvaru (R1225-1), Odebrat
  terén nechá přípojky.
- **V `main` od 25. 12. večer a 26. 12. 2026 (schváleno):** terén T2, zkosené základy, šatní tyč, skutečné tvary profilů a kování,
  ostění O1 (formát 173), kličky a kliky ve 3D, menu nábytku etapa 1 (zapnuté natrvalo 26. 12.).
- **Přednost má nábytek (pokyn uživatele 25. 12. 2026):** levé menu podle `docs/maketa-menu-nabytku.md`, stav
  `docs/STAV-nabytek-menu.md`. Ostatní oblasti stojí, dokud uživatel neřekne.
- **V `main` od 26. 12. 2026 večer (schváleno):** menu nábytku etapy 1–7 natrvalo, starý panel smazaný (formát 176); posuvné
  dveře podle skutečného kování (formát 177); výpis oken a výpis dveří; kontrola základu bez výšky (VO2612-1).
- **V `main` od 27. 12. 2026 (schváleno):** zakrývání nábytku v půdorysu (formát 178), podhledy P1 a P2 (formát 179,
  `docs/STAV-podhledy.md`), napojení příčky na stěnu nakreslenou později, výkres kusu nábytku a celé linky (formát 180,
  `docs/STAV-vykres-kusu.md`), podhledy P3 úrovně a rovná čela (formát 181), přehledné seznamy Obsahu Projekt a Pohledy
  (OB1 a OB2, `docs/STAV-obsah.md`), grafika na dílci (atyp A6, formát 182, `docs/STAV-atyp-grafika.md`; **etapy atypu
  A1 až A6 jsou tím hotové**), vlastní složky pro všechny pohledy (OB3, formát 183, `docs/STAV-obsah.md`); v Obsahu zbývá
  OB4 hromadné úpravy a OB5 Organizátor.
- **Podhledy P4 až P6** (hrany a kaslíky, ostrůvek, pohled na strop, výkres na list) jsou schválené 27. 12. 2026 a hotové.
- **V `main` od 28. 12. 2026:** linka – číslování za sebou, celková kóta horní řady, oprava výšky u myčky (ZN2812-2, 3, 5);
  podhledy P6 natrvalo (formát 187) a řez podhledem bez překryvu (ZN2812-4); jedna lišta „Vyšla nová verze programu“
  (ZN2812-1); ikona Uložit a zálohy na disku natrvalo (`docs/STAV-ukladani.md`).
- **Vydání 1 pracovní verze (28. 12. 2026, formát 187, schválil uživatel):** větev `prace`, web `…/BIM-light/prace/`.
  Od něj otevře každá další verze soubory všech vydání (`docs/postup-ci-prepinace.md` 8).
- **Vydání 2 pracovní verze (29. 12. 2026, formát 195, schválil uživatel):** natrvalo zapnuté zařizovací předměty
  (`docs/STAV-zarizovaci-predmety.md`) a doplnění kreslení v půdorysu (RK7, `docs/STAV-kresba-2d.md`). Soubory z vydání 1
  otevře beze ztráty; soubor uložený ve vydání 2 vydání 1 neotevře.
- **Vydání 3 pracovní verze (30. 12. 2026, formát 196, schválil uživatel):** podhledy P7–P9, oprava bezpečnosti a opravy
  z kontrol 29. a 30. 12.; [co je nového](revize/2026-12-31-vydani-3-co-je-noveho.md). Soubory z vydání 1 a 2 otevře beze
  ztráty; soubor uložený ve vydání 3 vydání 2 neotevře. Týž večer doplněná oprava: řez nekreslí vzdálenou střechu přes stěny.
- **Vydání 4 pracovní verze (31. 12. 2026, formát 200, schválil uživatel):** kaslík na trám (`docs/STAV-kaslik.md`), strop napojený
  na střechu, opravy z podkroví ([zkouška](revize/2026-12-31-zkouska-podkrovi.md)) a všechny návrhy po kontrolách;
  [co je nového](revize/2026-12-31-vydani-4-co-je-noveho.md). Soubory z vydání 1 až 3 otevře beze ztráty; soubor uložený ve
  vydání 4 vydání 3 neotevře. Venkovní žaluzie jsou v něm jen vypnuté.
- **Vydání 5 pracovní verze (1. 1. 2027, formát 203, schválil uživatel 31. 12.):** venkovní žaluzie (`docs/STAV-zaluzie.md`), Skrýt
  čáru (`docs/STAV-skryt-caru.md`), kóta od prvního kliku, rámeček uloženého pohledu, styl z řezu a fasády, opravy z podkroví
  a zrychlení; [co je nového](revize/2027-01-01-vydani-5-co-je-noveho.md). Soubory z vydání 1 až 4 otevře beze ztráty; soubor
  uložený ve vydání 5 vydání 4 neotevře. Volba u kaslíku v šikmině je v něm vypnutá.
- **Vydání 6 pracovní verze (1. 1. 2027 večer, formát 210, schválil uživatel):** zeď pod pozednicí a věnec, dutý okap, podhled
  a složení vikýře (`docs/STAV-vikyr.md`), sada v liště podle okna, šedá řezaných částí a *Skrýt v sadě* (`docs/STAV-zobrazeni.md`),
  kóty na osu, vrstvu a rám, opravy z podkroví ([zkouška](revize/2027-01-01-zkouska-vydani-6.md));
  [co je nového](revize/2027-01-01-vydani-6-co-je-noveho.md). Soubory z vydání 1 až 5 otevře beze ztráty; soubor uložený ve
  vydání 6 vydání 5 neotevře.
- **Vydání 7 pracovní verze (2. 1. 2027, formát 212, schválil uživatel):** Organizátor výkresů s názvem a seznamem pohledů
  (`docs/STAV-obsah.md`), otočení kresby na výkresu, čára vrstvy v šedém řezu (`docs/editor-typu-skladby.md`), kóty v řezu na
  vrstvy a šikmou střechu, *Skrýt kategorii*, čistší šedý řez a rychlejší kreslení (`docs/STAV-vykon.md`);
  [co je nového](revize/2027-01-02-vydani-7-co-je-noveho.md), [zkouška](revize/2027-01-02-zkouska-novinek.md). Soubory
  z vydání 1 až 6 otevře beze ztráty; soubor uložený ve vydání 7 vydání 6 neotevře.
- **V `main` od 28. a 29. 12. 2026 (schváleno):** podhledy P7 zařízení, P8 výpis a IFC, P9 kazety, lamely a akustika –
  hotové a natrvalo zapnuté (`docs/STAV-podhledy.md`).
- **V `main` od 30. 12. 2026 (schváleno týž den, „Náhledy ano“):** podhled v podkroví P10 (formát 197) a podhled popsaný slovy P11
  (`docs/STAV-podhledy.md`), čitelnější kóty, půdorys a fasáda (`docs/STAV-koty-nastaveni.md`), přesnější zakrývání nábytku v
  půdorysu. Seznam přepínačů `?flags=` je prázdný: `kaslik-sikmina` (`docs/STAV-kaslik.md`)
  a `smer-u-kurzoru` (`docs/STAV-presun-kopie.md`) schválil uživatel 1. 1. 2027 a jsou zapnuté natrvalo.
- **V `main` od 2. 1. 2027 (schváleno týž den):** kaslík s ruční šířkou pro každou část (formát 213, `docs/STAV-kaslik.md`), kóty v řezu
  po spádu, na kaslík, hřeben a střechu za řezem (`docs/STAV-koty-nastaveni.md`), do pracovní verze půjde s dalším vydáním.
- **Návrhy po kontrolách schválené 30. 12. 2026 („A ano, B ano“):** hotové výkazy, IFC a kontrola (B1, A11–A14), seznam výkresů
  a název stavby v razítku (A3, A4), výkres z exportu a kopie výkresu (A1, A2), balíčky 1 a 4;
  vše je ve vydání 4 ([akceptační listy](akceptace-po-kontrolach-2026-12-30.md)).
- **Kontroly 29. a 30. 12. 2026** (bez nových funkcí, chyby opravené v `main`; otázky k rozhodnutí jsou v jednotlivých zprávách):
  [editory](revize/2026-12-29-editory.md), [kreslení](revize/2026-12-29-kresleni.md),
  [Zpět a mazání](revize/2026-12-29-nemennost.md), [novinky](revize/2026-12-29-novinky.md),
  [panel a nápověda](revize/2026-12-29-panel-a-napoveda.md), [rychlost](revize/2026-12-29-rychlost-a-zbytek.md),
  [souhra náhledů](revize/2026-12-29-souhra-nahledu.md), [testy prvků](revize/2026-12-29-testy-prvku.md),
  [ukládání](revize/2026-12-29-ukladani.md), [výstupy](revize/2026-12-29-vystupy.md),
  [zastaralé výsledky](revize/2026-12-29-zastarale-vysledky.md), [zkušební stavby](revize/2026-12-29-zkusebni-stavby.md),
  [přenos a podklady](revize/2026-12-30-prenos-a-podklady.md), [situace a most](revize/2026-12-30-situace-a-most.md),
  [vzhled a 3D](revize/2026-12-30-vzhled-a-3d.md), [úklid a první kroky](revize/2026-12-30-uklid-a-prvni-kroky.md).
- Web: https://smatli42-cmd.github.io/BIM-light/ (z `main`), pracovní verze …/BIM-light/prace/, CI ~8 min.

## Další krok (fronta, pořadí určuje uživatel s koordinátorem)

0. **Teď na řadě (od 2. 1. 2027):** kratší kontroly na GitHubu jsou hotové, dál podle připomínek k vydání 7.
   Odloženo, dokud uživatel neřekne: situace S5, terén T3, základy Z5, zárubně O2, pouzdra O3.
1. **Deska sleduje stěny** – DS1a, DS1b, DS2 hotové (`docs/STAV-desky.md`). K rozhodnutí: automatické
   prodloužení stěny k nosné desce; vazba střechy na obrys budovy.
2. **Dělení ploch** – D2 (šikmé čáry a úpravy čar) i D3 (podlaha a strop) hotové a potvrzené 14. 12. 2026
   (`docs/navrh-deleni-ploch.md`).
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

Nad 40 KB je dvanáct dokumentů, nejvíc `docs/fronta-nalezu-2.md` a `docs/STAV-nabytek-atyp.md`; návrh: hotové etapy a vyřešené nálezy do `docs/archiv/`
(dělí jen uživatel).

Nálezy: `docs/fronta-nalezu.md`, `docs/fronta-nalezu-2.md`; připomínky: `docs/fronta-pripominek.md`. Otevřené
body oblastí jsou v části „Otevřené“ jednotlivých `docs/STAV-<oblast>.md` a v archivu.
