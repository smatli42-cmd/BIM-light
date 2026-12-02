# 62 – Sandbox: editor typů a editor okna

Rozsah: `apps/sandbox/src/ui/type-editor/` (22 souborů) a `ui/window-editor/` (9 souborů) – 31 souborů,
z toho 2 testy. Cesty jsou od `apps/sandbox/src/ui/`.

Jak jsem část četl: okno editoru typů, editor okna, jeho klávesy a 3D náhled okna řádek po řádku; editory
jednotlivých druhů typů (stěny, desky, střechy, trámy, okna, vikýře, schodiště, zábradlí) na volané příkazy.

Obecně: všechny úpravy typů jdou přes příkazy registru (56 volání, žádný zásah do modelu mimo ně), mazání
použitého typu je zakázané už v rozhraní a jádro ho odmítne znovu. Náhledy skladeb se kreslí stejnými
funkcemi šraf jako výkres. Rozložení náhledu a scéna 3D náhledu okna mají testy.

## Nálezy

**62-1 | window-editor/WindowEditor.tsx:52–62, priorities/PrioritiesDialog.tsx:68–69 | A | střední | jisté**
Ctrl+Z v editoru okna a v okně Priority volá obecné Zpět editoru. Historie je jedna pro celý projekt, takže
když už v dialogu není co vracet (nebo hned po otevření), Ctrl+Z vrátí poslední krok ve výkresu – třeba
smaže naposledy nakreslenou stěnu – a uživatel to za zakrytým výkresem nevidí. Komentář v kódu přitom říká
„nic nejde do výkresu“.
Návrh: při otevření dialogu si zapamatovat místo v historii a Zpět pustit jen k němu (stejný mechanismus jako
úpravy skupiny, 04-1); součást společné metody `undo()` z 60-2.

**62-2 | window-editor/Preview3D.tsx:12–15, window-editor/preview-scene.ts:149–186 | A | nízký | podezření**
3D náhled okna vytváří při každé změně typu (každá úprava v editoru) nový vykreslovač WebGL na stejném plátně
a starý jen uvolní (`dispose`), aniž by vynutil zánik jeho kontextu. Prohlížeče drží jen omezený počet
kontextů (obvykle 16) a při překročení zahodí nejstarší – tím může být hlavní 3D okno. Že k tomu při delší
práci v editoru opravdu dojde, jsem neověřoval v prohlížeči, proto podezření.
Návrh: vykreslovač vytvořit jednou na dobu života náhledu a při změně typu vyměnit jen tělesa ve scéně.

**62-3 | type-editor/TypeEditorDialog.tsx (`kindOf`, tělo dialogu), osm editorů druhů typů | B | nízký | jisté**
Editor typů rozlišuje osm druhů typů řadou podmínek (`kindOf`, vnořené `? :` v těle dialogu) a každý druh má
vlastní seznam, náhled a formulář psaný zvlášť. Společná je jen řádka vrstvy. Devátý druh typu (elektro,
povrchy) znamená další větev na několika místech – stejný vzorec jako 04-3.
Návrh: tabulka „druh typu → seznam, náhled, formulář“ a obecný seznam typů (duplikovat, smazat, použití).

## Bez nálezů

`type-editor/BeamProfileFields.tsx`, `BeamTypes.tsx`, `CompositionField.tsx`, `CompositionPreview.tsx`,
`DormerTypes.tsx`, `LayerRow.tsx`, `RailingTypes.tsx`, `RoofOverhangFields.tsx`, `RoofTypeEditor.tsx`,
`RoofTypes.tsx`, `SlabPreview.tsx`, `SlabTypeActions.tsx`, `SlabTypeEditor.tsx`, `SlabTypeList.tsx`,
`StairTypes.tsx`, `TypeList.tsx`, `WallTypeEditor.tsx`, `WindowTypes.tsx`, `preview-iso.ts`,
`preview-layout.ts`, `preview-paint.ts`, `preview-types.ts`; `window-editor/EditorPanel.tsx`,
`ElevationView.tsx`, `PanelProps.tsx`, `preview-scene.ts` (kromě 62-2) a testy.
