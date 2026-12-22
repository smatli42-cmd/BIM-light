// Editor typů – Stěny, Desky a Střechy ve variantě A (docs/maketa-editor-typu-ostatni.md, přepínač
// ?flags=editor-typu-skladby): data pro kostru okna (shell/) z typů projektu a společný seznam vrstev. Každá změna je
// příkaz registru se Zpět (základ 6).
import type { WallLayer } from '@bim-light/core';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { openUndoScope } from '../../../session/history.ts';
import type { Session } from '../../../session/session.ts';
import { windowUi } from '../../../session/window-state.ts';
import { useDrafts } from '../../field-picture/FieldScope.tsx';
import { panelStore } from '../../field-picture/panel-memory.ts';
import { tokens } from '../shell/keys.ts';
import { TypeShell } from '../shell/TypeShell.tsx';
import type { TypeSection } from '../shell/types.ts';
import { compositionOf, coreIndex, typesOf, type LayerCtx, type LayerKind, type LayerType } from './ctx.ts';
import { dimFieldOf, draftedModel, numDefs } from './fields.ts';
import { layerGroups } from './groups.ts';
import { headOf } from './head.tsx';
import { helpOf } from './help.ts';
import { heatSection } from './sec-common.tsx';
import { layersSection } from './sec-layers.tsx';
import { overhangSection, profilesSection, soffitSection } from './sec-roof.tsx';
import { edgeSection, kindSection, listSection, slopeSection } from './sec-slab.tsx';
import { refLineOf, refSection, wallPropsSection } from './sec-wall.tsx';
import { LayerTemplates } from './TemplateMenu.tsx';
import { layerPictures } from './views.ts';

const START = { open: ['layers'], tab: 'sc' };
const MEMORY = {
  wallType: panelStore('editor-typu-steny', START),
  slabType: panelStore('editor-typu-desky', START),
  roofType: panelStore('editor-typu-strechy', START),
};
const EMPTY = {
  wallType: 'Projekt zatím nemá typy stěn – vytvoř typ tlačítkem Nový.',
  slabType: 'Projekt zatím nemá typy desek – vytvoř typ tlačítkem Nový.',
  roofType: 'Projekt zatím nemá typy střech – vytvoř typ tlačítkem Nový.',
};

/** Sekce typu v pořadí, jak je architekt mění. */
export function layerSections(c: LayerCtx, t: LayerType): TypeSection[] {
  if ('bands' in t) return [layersSection(c), refSection(c, t), heatSection(c), wallPropsSection(c, t)];
  if ('slabFunction' in t) {
    const flat = t.slabFunction === 'roof' ? [slopeSection(c), edgeSection(c, t)] : [];
    return [
      layersSection(c),
      ...flat,
      kindSection(c, t),
      heatSection(c),
      listSection(c, t.mark, 'IfcSlabType'),
    ];
  }
  return [
    layersSection(c),
    overhangSection(c, t),
    soffitSection(c, t),
    profilesSection(c, t),
    heatSection(c),
    listSection(c, t.mark, 'IfcRoofType'),
  ];
}

/** Po Zpět / Znovu mohl otevřený typ zmizet: zůstat u stejného druhu. */
export const keepLayerType = (kind: LayerKind) => (s: Session) => {
  const types = typesOf(s.model, kind);
  if (s.typeEditor && !types[s.typeEditor]) s.typeEditor = Object.keys(types)[0] ?? s.typeEditor;
};

/** Vrstva s podrobnostmi po otevření typu: u střechy krokve, jinak druhá ve výpisu (první bývá jen povrch). */
const firstPick = (kind: LayerKind, layers: readonly WallLayer[]): number =>
  kind === 'roofType' ? Math.max(0, coreIndex(layers)) : Math.max(0, layers.length - 2);

interface Pick {
  readonly key: string;
  readonly band: number;
  readonly layer: number | null;
}

/** Vybraná vrstva a pás otevřeného typu; jiný typ začíná znovu. */
function usePick(s: Session, kind: LayerKind, id: string) {
  const [pick, setPick] = useState<Pick | null>(null);
  const top = (s.model.wallTypes[id]?.bands.length ?? 1) - 1;
  const band = pick?.key === id ? Math.min(pick.band, top) : top;
  const layers = compositionOf(s.model, { kind, id, band })?.layers ?? [];
  const now = pick?.key === id ? pick.layer : firstPick(kind, layers);
  const layer = now !== null && now < layers.length ? now : null;
  return {
    band,
    layer,
    select: (l: number | null) => setPick({ key: id, band, layer: l }),
    setBand: (b: number) => setPick({ key: id, band: b, layer: null }),
  };
}

export function LayerShell({ s, kind }: { s: Session; kind: LayerKind }) {
  // Zpět v okně nevrátí nic staršího než jeho otevření (společná hranice s okny a dveřmi).
  useEffect(() => {
    openUndoScope(s, 'type-editor', () => s.typeEditor !== null || !!windowUi(s).editor?.back);
  }, [s]);
  const [drafts, setDraft] = useDrafts();
  const [dim, setDim] = useState<{ id: string; v: number } | null>(null);
  const id = s.typeEditor ?? '';
  const m = s.model;
  const t = typesOf(m, kind)[id];
  const { band, layer: selected, select, setBand } = usePick(s, kind, id);
  const groups = useMemo(() => layerGroups(m, kind), [m, kind]);
  const defs = useMemo(
    () => (t ? numDefs(m, { kind, id, band }, selected) : []),
    [m, kind, id, band, selected],
  );
  const shown = useMemo(() => draftedModel(s, defs, drafts), [m, defs, drafts]);
  const ref = t && 'bands' in t ? refLineOf(s, t) : 'face';
  // Stejný předmět = stejný obrázek; výběr vrstvy ani najetí ho nepřekreslí.
  const subject = useMemo(() => ({ shown, id, band, ref }), [shown, id, band, ref]);
  const c = compositionOf(m, { kind, id, band });
  const ctx: LayerCtx | null = c
    ? {
        ...{ s, m, kind, id, band, c, layers: c.layers, selected, select, setBand },
        typed: (field) => (dim?.id === field ? dim.v : undefined),
        run: (name, params) => s.run(name, { typeId: id, ...params }).ok,
      }
    : null;
  const pickPart = (d: string) => {
    const no = tokens(d).find((x) => /^l\d+$/.test(x));
    if (no && c) select(c.layers.length - Number(no.slice(1)));
  };
  return (
    <TypeShell
      groups={groups}
      current={t?.id ?? null}
      onOpen={(next) => ((s.typeEditor = next), s.changed())}
      create={(close) => <LayerTemplates s={s} kind={kind} close={close} />}
      head={t ? headOf(s, kind, t) : null}
      subject={subject}
      views={t ? layerPictures(shown, { kind, id, band }, ref) : []}
      sided={[]}
      help={ctx ? helpOf(shown, kind, compositionOf(shown, ctx)?.layers ?? []) : {}}
      field={(d) => dimFieldOf(s, defs, d)}
      onDraft={setDraft}
      onDim={(field, v) => setDim(v === null ? null : { id: field, v })}
      onPart={pickPart}
      sections={ctx && t ? layerSections(ctx, t) : []}
      memory={MEMORY[kind]}
      empty={EMPTY[kind]}
    />
  );
}
