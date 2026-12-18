# STAV – P2b vlastní parametrické šablony nábytku

Návrh: `docs/navrh-p2b-sablony.md` (pojetí z `docs/navrh-volny-nabytek.md` 4.10, uživatel 2026-12-12).
Jednotný předmět (model + uložení + funkce, ke schválení, mění PS2–PS8): `docs/navrh-jednotny-predmet.md`.

## Stav

- 2026-12-18: **návrh schválen** uživatelem („Schvaluji, sdílení“). Rozhodl Code 1–15 potvrzené.
- Pořadí etap: **PS1–PS5, pak PS8 sdílení, pak PS6–PS7 editor.**
- Další krok: PS1 Jazyk vzorců (jen jádro, bez formátu dat), pak PS2 Šablona jako data
  (`SCHEMA_VERSION` +1, náhled `nahledy/sablony`, přepínač `?flags=sablony`).

## Etapy

| Etapa | Obsah | Odhad | Stav |
|---|---|---|---|
| PS1 | jazyk vzorců (parser bez `eval`, české chyby, limity) | 1 den | na řadě |
| PS2 | šablona jako data, kvádr / zaoblený kvádr, příkazy, evaluate, přepočet kusů | 1–1,5 dne | – |
| PS3 | válec, vytažený obrys, profil po dráze, zkouška rozsahů (flex) | 1 den | – |
| PS4 | půdorys z dílů ve 3 podrobnostech, pohled a řez z těles | 1 den | – |
| PS5 | AI cesta (language, pokyny AI, scénář, `$sheet` z PDF) | 1 den | – |
| PS6 | editor šablony (strom, vlastnosti, náhled; maketa Fable) | 1,5 dne | – |
| PS7 | kóty měr v náhledu, obrys dílu v Editoru 2D | 1 den | – |
| PS8 | sdílení (JSON, schránka, šablony projektu), pole pro výkaz | 0,5–1 den | – |

## Otázka pro uživatele (rozhodnuto 2026-12-18)

Po AI cestě (PS1–PS5) nejdřív ruční editor, nebo sdílení? Uživatel: **sdílení dřív** (PS8 před PS6–PS7).

## Rozhodl Code (potvrzeno uživatelem 2026-12-18)

Seznam 1–15 v `docs/navrh-p2b-sablony.md` kap. 11 (šablona jako JSON s adaptérem na `ItemTemplate`,
bez referenčních rovin, česká jména měr, obálka z dílů, přepočet kusů po změně šablony, parser bez `eval`
s limity, povinná zkouška rozsahů, půdorys z dílů, atyp = výroba / šablona = zařízení, `cabinet/` jen
importem, natočení dílu až po P2b).
