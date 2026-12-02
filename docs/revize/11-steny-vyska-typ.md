# 11 – Stěny: výška, vlastnosti, typy stěn

Rozsah: `packages/core/src/wall-height/`, `wall-props/`, `wall-type/`, `commands/wall-type/` – 34 souborů
(z toho 10 testů a 4 migrace, ty jsou v části 03). Cesty jsou od `packages/core/src/`.

Obecně: každá změna typu jde přes `putValidType` (kontrola vrstev, materiálů, jádra, jedinečného názvu a značky,
uložení skladby). Typ stěny je seznam výškových pásů s vrstvami (základ 10), poslední pás musí sahat do vršku.
Vlastnosti stěn (nosná, vnější, požární odolnost) mají jeden popis, ze kterého vzniká schéma i mapování na IFC
(základ 15b).

## Nálezy

**11-1 | commands/wall-type/edit.ts:92–128 (+ wall-type/usage.ts:6–10, dormer/parts.ts:49) | A | nízký | jisté**
„Použití typu stěny“ se počítá jen podle stěn. Typ vikýře (`dormerTypes`) ale na typy stěn také odkazuje
(`frontWallTypeId`, `cheekWallTypeId`). `wallType.purgeUnused` smaže typ, který používá jen typ vikýře,
a `wallType.delete` s náhradou přepíše typ vygenerovaným stěnám vikýře, ale typ vikýře nechá ukazovat na smazaný
typ. Další přepočet nebo vložení vikýře pak vytvoří stěny s neexistujícím typem a skončí obecnou výjimkou
(„Typ stěny … neexistuje“) místo srozumitelného odmítnutí. Model se tím nepoškodí (příkaz se nepotvrdí).
Návrh: do použití typu započítat i typy vikýřů a při mazání s náhradou typ vikýře přepsat také.

**11-2 | wall-height/base-slab.ts:27–46 | C | nízký | podezření**
Výpočet spodku a vršku stěn vůči deskám si drží mezipaměť podle celého objektu `Model`. Každý příkaz i každý
náhled při tažení vytvoří nový model, takže se mezipaměť zahodí a vše se počítá znovu, i když se změnil jen
pohled nebo nesouvisející prvek. Uvnitř se pro každou stěnu prochází všechny desky a případně všechny ostatní
stěny. Stejný vzor mají `wall/geometry-bands.ts:35` a další mezipaměti podle modelu.
Návrh: klíčovat podle částí modelu, na kterých výpočet závisí (`elements`, `storeys`, `wallTypes`, `slabTypes`,
`compositions`) – ty se při změně pohledu nebo kót nemění.

**11-3 | commands/wall-type/properties.ts:14–46 | D | nízký | jisté**
`wallType.setProperties` a `wallType.setMark` zapisují typ přímo, mimo společnou funkci `putValidType`, kterou
používají všechny ostatní příkazy typů. Dnes to nevadí (mění jen vlastnosti a značku a značku kontrolují
samy), ale kontrola značky je tu napsaná podruhé. Návrh: i tyto dva příkazy vést přes `putValidType`.

## Bez nálezů

`wall-type/types.ts`, `validate.ts`, `composition.ts`, `library.ts`; `wall-props/types.ts`, `resolve.ts`,
`params.ts`; `wall-height/resolve.ts`, `attach.ts` (smazaná deska stěnu odpojí se stejnou výškou),
`top-choices.ts`, `top-profile.ts`; `commands/wall-type/shared.ts`, `edit.ts` (poslední typ smazat nejde,
použitý typ jen s náhradou), `layers.ts`, `load.ts` (materiál z knihovny se doplní, existující se nepřepíše).
