# 65 – Sandbox: rozhraní, drobné složky 3

Rozsah: `apps/sandbox/src/ui/railing/` (2), `roof-frame/` (5), `samples/` (3), `schedule/` (3), `stair/` (5),
`storeys/` (3) – 21 souborů, z toho 1 test. Cesty jsou od `apps/sandbox/src/ui/`.

Jak jsem část četl: okno výkazu, panel schodiště, otevření ukázky a akce podlaží řádek po řádku; zábradlí
a okno krovu na volané příkazy.

Obecně: otevření ukázky nejdřív uloží rozpracovaný projekt a ukázka, která se nepostaví, nezasekne start
(hláška a prázdný projekt). Akce podlaží (vložit, duplikovat, smazat, přejmenovat) jsou jednotlivé příkazy.

## Nálezy

**65-1 | schedule/ScheduleWindowView.tsx:15–19 | C | střední | jisté**
Otevřené okno výkazu počítá celou tabulku (`computeSchedule` – průchod všemi prvky zdroje včetně výměr) při
každém vykreslení bez mezipaměti, a protože okno pohledu se překresluje při každém pohybu myši (58-1, 64-1),
počítá se výkaz při každém pohybu myši v sousedním okně.
Návrh: `useMemo` podle dvojice model × definice výkazu (stejně jako náhled v okně Priority).

**65-2 | stair/StairInfo.tsx:32–38 a 57 (`toolChecks`) | C | střední | jisté**
S aktivním nástrojem Schodiště info box při každém vykreslení zkusmo provede celý příkaz
`stair.createPreset` (náhled včetně následných úprav, 01-7), z výsledku spočítá geometrii schodiště
a kontroly ČSN – jen aby ukázal kontrolu výchozího nastavení. Děje se to při každém pohybu myši (58-1).
Návrh: kontrolu výchozího nastavení počítat funkcí jádra bez příkazu (výpočet schodiště z parametrů),
případně `useMemo` podle parametrů nástroje a modelu.

## Bez nálezů

`railing/*`, `roof-frame/*`, `samples/SamplesDialog.tsx`, `samples/open.ts` a test, `schedule/ScheduleSettings.tsx`,
`schedule/ScheduleTable.tsx`, `stair/StairFields.tsx`, `StairPartsFields.tsx`, `StairQuick.tsx`,
`StairTypeFields.tsx`, `storeys/*` (podmínka „prázdné podlaží“ – nález 06-1; export CSV – nález 40-1).
