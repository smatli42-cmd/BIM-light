# 21 – Krov (generátor trámů ze střechy)

Rozsah: `packages/core/src/roof-frame/` (25 souborů) a `commands/roof-frame/` (5 souborů), z toho 5 testů.
Cesty jsou od `packages/core/src/`.

Jak jsem část četl: data, generátor (`generate.ts`), navázaný přepočet (`follow.ts`) a příkazy řádek po řádku;
výpočet jednotlivých částí krovu (`rafters.ts`, `trusses.ts`, `truss-*.ts`, `collars.ts`, `trimmers.ts`,
`members.ts`) na stavbu a krajní případy.

Obecně: vzorové provedení základu 16. Krov je nastavení navázané na střechu, trámy nesou odkaz na generátor
a klíč části; přepočet podle klíče zachová id trámu, ručně upravený trám se zamkne a nepřepíše, smazaný trám
se zapíše do `removed` a znovu nevznikne, „vrátit vše“ ho obnoví. Pole nastavení mají jeden popis
(`FRAME_FIELDS`), ze kterého vzniká schéma příkazu i okno průvodce (základ 15). Smazání střechy krov smaže.

## Nálezy

**21-1 | roof-frame/generate.ts:27–61 (`toBeam`) a :64–85 (`generateFrame`) | C | střední | podezření**
Přepočet krovu vytvoří každý nezamčený trám znovu jako nový objekt, i když vyjde úplně stejný. Přepočet se
spouští i při změnách, které se krovu většinou netýkají (jakákoli úprava skladby, typu trámu nebo podlaží –
`roof-frame/follow.ts:11`). Důsledky: (a) zahodí se všechny mezipaměti závislé na trámech a `elements`,
(b) navázaný přepočet skupin, který běží až po krovu, uvidí „změněné“ členy – skupina obsahující trámy
generátoru (např. plná vazba) se pak přenáší do všech propojených instancí, i když se nic nezměnilo (viz 08-2).
Otvory schodiště to řeší správně: nezměněný otvor nechají být (`stair/follow.ts:42`).
Návrh: v `generateFrame` porovnat nový trám se starým a při shodě ponechat starý objekt; test „úprava skladby
stěny nezmění identitu trámů krovu“.

**21-2 | roof-frame/generate.ts:11–14 (`frameBeams`), :16–17 (`frameOfRoof`) | C | nízký | jisté**
Trámy jednoho krovu i krov jedné střechy se hledají průchodem všech prvků, resp. všech krovů modelu, při každém
volání (přepočet, dotazy, mazání). U modelu s více střechami roste s počtem prvků × počtem krovů.
Návrh: index „generátor → jeho prvky“ v mezipaměti podle `model.elements` (poslouží i schodišti a vikýři).

## Bez nálezů

`types.ts`, `defaults.ts`, `spec.ts`, `params.ts`, `params-trusses.ts`, `members.ts`, `rafters.ts`, `collars.ts`,
`trimmers.ts`, `trusses.ts`, `truss-geom.ts`, `truss-lying.ts`, `truss-braces.ts`, `truss-list.ts`,
`truss-settings.ts`, `drawings.ts`, `follow.ts`, `project.ts`; `commands/roof-frame/create.ts` (druhý krov
na téže střeše se odmítne, typ trámu musí existovat), `edit.ts`, `existing.ts`, `drawings.ts`, `all.ts`.
