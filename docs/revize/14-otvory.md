# 14 – Otvory ve stěnách

Rozsah: `packages/core/src/opening/` (33 souborů) a `commands/opening/` (8 souborů), z toho 8 testů (39 případů)
a 3 migrace (část 03). Cesty jsou od `packages/core/src/`.

Obecně: otvor je samostatný prvek s odkazem na hostitele a polohou po délce stěny (základ 19, 4), stěnu
„vyřízne“ výpočet, nic se neukládá jako kresba. Platnost otvoru se kontroluje na dvou místech nezávisle:
v příkazu (`assertOpenings`) a v editoru po každém příkazu (`openingViolations` – otvor mimo stěnu, přes výšku
stěny, překryv s jiným otvorem, nika hlubší než stěna). Oblouková stěna má vlastní větev (radiální / rovnoběžné
ostění). Kresba otvoru bere pero, barvu i typ čáry z funkce grafiky a z jedné tabulky použití čar (`LINE_USE`).
Při přesunu otvoru na jinou stěnu se kóty navázané na jeho hrany převedou s ním (`rehostOpenings`).

## Nálezy

**14-1 | opening/geometry.ts:10–13 (+ opening/plan-cut.ts – `cuttingOpenings`, opening/spec.ts:15–18) | C | nízký | jisté**
`openingsOf(model, wallId)` při každém volání profiltruje a seřadí všechny otvory modelu. Volá se pro každou
stěnu při počítání její geometrie (`cuttingOpenings`), při kontrole otvoru, dočasných kótách a hledání –
dohromady počet stěn × počet otvorů na jeden přepočet podlaží. Stejný vzorec jako 10-1.
Návrh: index „stěna → její otvory“ v mezipaměti podle záznamu `model.openings`.

## Bez nálezů

`types.ts`, `geometry.ts` (kromě 14-1), `along.ts`, `footprint.ts`, `edges.ts`, `host-at.ts`, `rehost.ts`,
`follow.ts`, `validate.ts`, `limits.ts`, `warnings.ts`, `temporary.ts`, `pick.ts`, `name.ts`, `spec.ts`,
`plan-cut.ts`, `cutters.ts`, `overlap-cuts.ts`, `insulation-overlap.ts`, `jamb.ts`, `jamb-map.ts`, `draw.ts`,
`renovation.ts`; `commands/opening/create.ts`, `edit.ts` (rozměr okna / dveří s výplní mění jen typ),
`copy.ts`, `floor.ts`, `plan-display.ts`, `shared.ts`, `all.ts`.
