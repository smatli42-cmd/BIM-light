# Chybovost modelů po krocích

Podle této tabulky koordinátor doporučuje model a effort pro další krok: nižší model, dokud nedělá zbytečné
chyby; když opakuje chybu téhož druhu, další krok téhož druhu jde na vyšší model.

Vyplňuje session na konci kroku (řádek přidá do commitu se STAV), chyby nahlášené uživatelem doplní koordinátor.
Sloupce: **CI napoprvé** = první push kroku prošel GitHub Actions; **kontrola** = nálezy kontroly rozdílu
(`docs/kontrola-kroku.md`) chyby / rizika; **k opravě** = kolikrát se session vracela k opravě vlastní práce
(padlý test po „hotovo“, oprava po kontrole, druhý push); **od uživatele** = chyby, které našel uživatel.

| Krok | Datum | Model | Effort | CI napoprvé | Kontrola (chyby / rizika) | K opravě | Od uživatele | Poznámka |
|---|---|---|---|---|---|---|---|---|
| Kolo 6 – odolnost kresby | 2026-12-04 | Fable 5.2 | high | ano | – | 0 | – | Session ukončila tah před pushem, koordinátor ji popostrčil (ne chyba). Kontrola rozdílu ještě nebyla. |
| Kolo 7 – schránka a kóty | 2026-12-04 | Fable 5.2 | high | ano | – | 0 | – | Kontrola rozdílu ještě nebyla. |
| Kolo 8 – chyby příkazů | 2026-12-04 | Fable 5.2 | high | ano | 2 / 2 (zkušební běh, dodatečně) | 0 | – | Session ukončila tah před pushem, koordinátor ji popostrčil (ne chyba). Kontrola rozdílu po pushi našla 2 chyby (R1204-1, R1204-2). |
| Zkušební kontrola kola 8 (`45ce12a..8b18f69`) | 2026-12-04 | Sonnet 5.5 | medium | – | 2 / 2 (+2 drobnosti) | – | – | První běh pomocníka: 52 souborů za 1,5 min, 132 tis. tokenů. Obě chyby ověřené čtením kódu, ale čísla řádků bral z výpisu rozdílu (opraveno v pokynech). Nálezy R1204-1 až 6 ve frontě, neopraveno. |
| Systém průběžné kontroly (jen dokumenty) | 2026-12-04 | Sonnet 5.5 | high | ano | nespuštěna (jen dokumenty) | 0 | – | Soubor pomocníka do `.claude/agents/` vedlejší session zapsat nesmí – vložila ho hlavní session. |
| Kolo 9 – ukládání, migrace, styly | 2026-12-04 | Opus 5.5 | high | ano | 0 / 2 (+2 drobnosti) | 1 | – | 5 nálezů + 35-2, 02-6, většina 03-1. Pomocník `kontrola-rozdilu` naběhl jako vlastní typ subagenta (první ostrý běh): 40 souborů za 33 s, 36 tis. tokenů; jedna z drobností neplatila. Nový test na skutečných starých souborech našel chybu migrace 16 → 17 (opraveno). K opravě: e2e Uložit → Otevřít spadl po 02-3 (Playwright dává stažení dočasné jméno) – test ukládá pod navrženým jménem. |
| Rozbor nábytku na míru (jen dokumenty) | 2026-12-04 | Opus 5.5 | medium | ano | nespuštěna (jen dokumenty) | 0 | – | Rešerše webem; vzorové české výkresy nábytku (PDF na theses.cz) nešly načíst, zvyklosti výkresu zčásti neověřeny. |
| S5a – ocelové schodiště (sloupek, patky, kotvení zábradlí) | 2026-12-04 | Opus 5.5 | high | ano | 0 / 1 (+3 drobnosti) | 1 | – | Kontrola 36 souborů za 1 min: riziko (typ trámu použitý sloupkem šel smazat) opraveno s testem, nesourodá výchozí patka sjednocena, pomocná čára úchopu do fronty (R1204-9), třetí drobnost (STAV.md) jen kvůli pořadí – dokumenty se psaly souběžně. Vlastní chyba při práci: ukázka bez stěny neprošla testem ukázek, test řezu vzal automatický pohled místo řezu. |
| Přejmenování `apps/sandbox` → `apps/web`, „Nový projekt“ | 2026-12-04 | Sonnet 5.5 | medium | ano | 0 / 0 (+1 drobnost) | 0 | – | Kontrola 700 souborů (asi 670 čistých přesunů) za 35 s; drobnost = staré cesty v návrzích a rozhodnutí, do fronty (R1204-10). |
| S4a – zabíhavé stupně schodiště | 2026-12-04 | Opus 5.5 | high | ano | 1 / 1 (+2 drobnosti) | 1 | – | Kontrola 50 souborů za 1,5 min: chyba (posun bodu čáry úchopem měnil zabíhavé stupně na podestu) opravena s testem, riziko výkonu do fronty (R1204-11), drobnost u kontroly mezí pravidel opravena, ukázkový dům záměrně beze změny. Rozsah: jen zabíhavé stupně, točité a vřetenové zbývají. Vlastní chyby: předpoklad „rozvinutí dá užší stupně než úměrnost“ neplatil, e2e spuštěno bez konfigurace, prettier na e2e souboru. |
| Návrh schodiště a AI (jen dokumenty) | 2026-12-04 | Opus 5.5 | medium | – | nespuštěna (jen dokumenty) | 0 | nedostatečné: „model neví nic“, chybí praxe (výrobci, vzor výkresu ČSN) – znovu na Fable 5.2 | Rešerše dvěma subagenty (Sonnet) webem; konfigurátory českých výrobců a vzorový výkres schodiště v DSP / DPS nedohledány. Velikost registru pro AI změřena (448 nástrojů, 432 KB). |
| Návrh schodiště a AI 2 – stopa, kostra, díly (jen dokumenty) | 2026-12-06 | Fable 5.2 | high | ne – nestabilní e2e mimo krok (fronta R1206-1) | nespuštěna (jen dokumenty) | 0 | – | Rešerše čtyřmi pomocníky souběžně (kresba ČSN, konstrukce, programy, AI): text ČSN 01 3420 o schodištích a vzorové výkresy nalezeny v převzatých kopiích (web.archive.org, SPŠ, VŠB) a ověřeny na obrázcích; katalogy jmenovaných českých výrobců, Ardit a výrobní programy nedohledány. Podklady ve dvou souborech (limit 40 KB). |
| Oprava nestabilního e2e procházky ve 3D (R1206-1) | 2026-12-06 | Opus 5.5 | – | | nespuštěna (jedna změna testu) | 0 | – | Koordinátor v hlavním chatu: test čeká na posun dotazem místo 400 ms; lokálně 3× zeleně. |
