# 66 – Sandbox: styly (CSS)

Rozsah: `apps/sandbox/src/styles/` – 28 souborů, 3 000 řádků (a `view3d/view3d.css` z části 57).
Cesty jsou od `apps/sandbox/src/styles/`.

Jak jsem část četl: `theme.css` celý; ostatní soubory strojově – barvy zapsané napevno, proměnné použité
a nedefinované, pořadí vrstev (`z-index`), `!important`, viditelnost fokusu – a nalezená místa ručně.

Obecně: vzhled stojí na proměnných motivu (`theme.css`, světlý a tmavý motiv, 365 použití `var(--…)`),
barev zapsaných napevno mimo motiv je jen pár. Velikost rozhraní se mění jednou proměnnou. `!important` je
pětkrát, tlačítka mají viditelný fokus z klávesnice. Soubory jsou rozdělené po částech rozhraní, žádný
nepřekračuje limit velikosti.

## Nálezy

**66-1 | schedule.css:40 | A | nízký | jisté**
Záhlaví tabulky výkazu má pozadí `var(--panel)`, ale proměnná `--panel` není nikde definovaná a zápis nemá
náhradní hodnotu – pozadí je tedy průhledné. Záhlaví je přitom přilepené nahoře (`position: sticky`), takže
při rolování dlouhého výkazu řádky prosvítají pod názvy sloupců.
Návrh: použít existující `--surface` (nebo `--bg`).

**66-2 | dim-settings.css:68, infobox-content.css:275 a 278, panels.css:109, temp-frame.css:5 a 20 | D | nízký | jisté**
Další proměnné, které motiv nedefinuje (`--border`, `--ok`, `--warn`), fungují jen díky náhradní hodnotě
zapsané pro světlý motiv – v tmavém motivu tak zůstává světlá barva (zelená a oranžová kontroly ČSN mají na
tmavém podkladu slabší kontrast). Náhled skladby má bílé pozadí napevno (to je záměr – papír výkresu?
v kódu to řečeno není) a rámeček dočasného skrytí tyrkysovou napevno.
Návrh: doplnit `--ok`, `--warn`, `--border`, `--temp` do obou motivů; test, který projde CSS a ohlásí
proměnnou bez definice (jde napsat jako krátký skript v `tools/`).

**66-3 | floating.css, find-bar.css, lessons.css, priorities.css, safe.css, layout.css (`z-index`) | D | nízký | jisté**
Pořadí vrstev je rozeseté po šesti souborech jako čísla 1–61 a 1000 bez společného přehledu; o tom, co
překryje co (nabídka × dialog × lekce × hledání), rozhoduje shoda čísel v různých souborech (40 je
v `find-bar.css` i `priorities.css`).
Návrh: pojmenované proměnné vrstev v `theme.css` (`--z-menu`, `--z-dialog`, `--z-lesson`…).

## Bez nálezů

`theme.css`, `fonts.css`, `controls.css`, `layout.css`, `appbar.css`, `bottom-bar.css`, `window-top.css`,
`active-hover.css`, `panels.css`, `infobox-content.css`, `floating.css`, `groups.css`, `help.css`,
`icon-gallery.css`, `lessons.css`, `priorities.css`, `project.css`, `roof-frame.css`, `safe.css`,
`samples.css`, `storeys.css`, `type-editor.css`, `window-editor.css`, `beam-schema.css`, `find-bar.css`,
`dim-settings.css`, `temp-frame.css` (vše kromě 66-1 až 66-3).
