# Návrh: ovládání uložených pohledů jako v Revitu (2026-12-12)

Připomínka uživatele 2026-12-12: chybí „Nový pohled“, přidaný pohled nejde upravit ani smazat, není jasné, jak
se vrátit k práci v sadě Studie. Vzor: **prohlížeč projektu v Revitu** (otevřený pohled je zvýrazněný, pravým
tlačítkem Otevřít / Duplikovat / Přejmenovat / Smazat, každý pohled se rovnou upravuje tak, jak bude na výkresu).

## Proč to dnes mate (a jak to jde i dnes)

„+ Uložit pohled“ pohled **založí, ale neotevře** – okno dál ukazuje pracovní okno podlaží, takže další úpravy
jdou do něj, ne do nového pohledu. Otevírá se až **dvojklikem** v seznamu (nikde to nepíše). Smazat jde jen
dole v *Nastavení pohledu*. Dnes tedy: + Uložit pohled → **dvojklik** na nový řádek → upravovat (ukládá se samo)
→ zpět klikem na podlaží v Obsah ▸ Projekt nebo na sadu nahoře → smazat v *Nastavení pohledu ▸ Smazat pohled*.

## Co se změní (vše za přepínačem `?flags=pohledy-ovladani`, formát dat beze změny)

1. **Nový pohled = kopie toho, co vidím, a hned se otevře.** Nahoře v Obsah ▸ Pohledy tlačítko
   **„+ Nový pohled z okna“** (dnešní „+ Uložit pohled“): založí pohled se stejným podlažím, stylem, měřítkem
   a úpravami, **otevře ho** a název je hned připravený k přepsání (Enter potvrdí). Ikona „Nový pohled“
   v hlavičce okna dělá totéž; dnešní formulář „podlaží + styl + měřítko“ zůstane jako druhá volba
   **„Nový prázdný pohled…“**.
2. **Klik pohled otevře** (jako podlaží v záložce Projekt); dvojklik dál otevírá. Otevřený pohled je
   v seznamu **tučně s modrým pruhem a štítkem „otevřený“** a *Nastavení pohledu* i výčet úprav pod seznamem
   patří vždy jemu.
3. **Pravé tlačítko na pohledu i tlačítko ⋯ na řádku:** Otevřít · Duplikovat · Přejmenovat (F2) ·
   Smazat (Delete). Duplikát se jmenuje „Půdorys 1.NP (2)“ a otevře se. Smazat se ptá jen tehdy, je-li pohled
   umístěný na výkresu („zůstane tam prázdné místo“); jinak maže hned, vrátit jde Zpět.
4. **Okno jasně říká, co ukazuje.** Pod hlavičkou okna s uloženým pohledem tenký pruh:
   *„Uložený pohled **Půdorys 1.NP (2)** · styl Studie · úpravy se ukládají do tohoto pohledu“*
   a tlačítko **„← Pracovní okno 1.NP“**. Záložka pracovního okna má text „1.NP · pracovní“, záložka uloženého
   pohledu jeho název. Rozbalovací seznam pohledů v hlavičce dělí položky na *Pracovní okna* a *Uložené pohledy*.
5. **Návrat k práci v sadě:** tlačítko v pruhu (bod 4), klik na podlaží v Obsah ▸ Projekt, nebo klik na sadu
   (Studie / Projekt / …) – ta vždy přepne **pracovní okno**; nápověda tlačítka sad to řekne.

Nic se neruší: hromadné změny (zaškrtávátka), složky, výčet úprav, zámek, Nastavení pohledu i jeho
„Smazat pohled“ zůstávají.

## AI, testy, nápověda

- Jádro: `view.save` u uloženého pohledu pojmenuje kopii „<název> (2)“ (dnes „Půdorys <podlaží>“); jinak příkazy
  `view.save`, `view.rename`, `view.delete`, otevření `app_view`. Krok ve scénáři AI (založit → přejmenovat →
  duplikovat → smazat) a e2e klikem jako uživatel (+ Nový pohled z okna → úprava vrstvy jde do pohledu → ← Pracovní
  okno → pravé tlačítko Smazat).
- Ukázka `?ukazka=pohledy-ovladani`, nápověda `ulozene-pohledy.md` přepsaná jednoduše krok za krokem.

**Rozhodnutí uživatele 2026-12-12:** návrh schválen; **jeden klik v seznamu pohled rovnou otevře** („Ano,
jedním klikem“). Hotovou funkci uživatel schválil týž den („ovladani pohledu OK“), přepínač zapnut natrvalo
a Rozhodl Code PO1–PO6 v `STAV-zobrazeni.md` potvrzena.

**Rozhodl Code** (zapíšu do `STAV-zobrazeni.md`): smazání bez otázky kromě pohledu na výkresu (Revit se ptá
jen tehdy); filtr seznamu je při zapnutém přepínači výchozí „Všechny sady“ (Revit ukazuje všechny pohledy –
nový pohled jiného stylu by jinak v seznamu zmizel).
