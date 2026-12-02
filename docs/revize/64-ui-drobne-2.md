# 64 – Sandbox: rozhraní, drobné složky 2

Rozsah: `apps/sandbox/src/ui/help/` (4), `icons/` (6), `layout/` (13), `lessons/` (3), `priorities/` (4) –
30 souborů, z toho 2 testy. Cesty jsou od `apps/sandbox/src/ui/`.

Jak jsem část četl: okno pohledu a jeho záložky, horní lištu, vykreslení nápovědy a náhled napojení v okně
Priority řádek po řádku; ikony, paletu, lištu příkazů, průvodce lekcí a seznam priorit na stavbu.

Obecně: paleta nástrojů, lišta příkazů a klávesy se skládají z jedné tabulky nástrojů a z registru příkazů
(základ 15), ikony mají test úplnosti. Nápověda se kreslí z datové struktury (bez vkládání HTML), odkazy
ven se otevírají v novém okně bez přístupu k aplikaci (`noreferrer` / `noopener`).

Ověřeno z dřívější poznámky 13-3: náhled napojení v okně Priority (`priorities/JoinPreviewView.tsx:69–74`)
je v mezipaměti podle modelu (`useMemo`), při pohybu myši se znovu nepočítá – bez nálezu.

## Nálezy

**64-1 | layout/ViewWindow.tsx:26–34, layout/InfoBox.tsx, layout/ContentPanel.tsx, layout/AppBar.tsx, layout/BottomBar.tsx, layout/CommandBar.tsx, layout/ToolPalette.tsx | C | střední | jisté**
Místo, kde se projevuje 58-1: všech sedm hlavních částí rozložení volá `useSession`, takže se při každém
pohybu myši znovu sestavují včetně obsahu – okno pohledu tím překreslí i vložené okno řezu nebo výkazu
(61-2, 65-1). Samostatný nález jen kvůli seznamu souborů pro opravu; řešení je 58-1.

## Bez nálezů

`help/*`, `icons/*`, `layout/QuickPick.tsx`, `Splitter.tsx`, `ToolButtons.tsx`, `WindowSplitter.tsx`,
`WindowTabs.tsx`, `tool-defs.ts`; `lessons/*` (běh cvičné lekce je nález 05-1); `priorities/*` (Ctrl+Z
v dialogu je nález 62-1).
