// Editor typů – Stěny, Desky a Střechy ve variantě A (docs/maketa-editor-typu-ostatni.md):
// data pro kostru okna (shell/) z typů projektu a společný seznam vrstev. Každá změna je
// příkaz registru se Zpět (základ 6).
import { useEffect, useMemo, useState } from 'preact/hooks';
import { openUndoScope } from '../../../session/history.ts';
import type { Session } from '../../../session/session.ts';
import { useDrafts } from '../../field-picture/FieldScope.tsx';
import { panelStore } from '../../field-picture/panel-memory.ts';
import { tokens } from '../shell/keys.ts';
import { TypeShell } from '../shell/TypeShell.tsx';
import type { TypeSection } from '../shell/types.ts';
import { compositionOf, EMPTY_TAB, typesOf, type LayerCtx, type LayerKind, type LayerType } from './ctx.ts';
import { dimFieldOf, draftedModel, numDefs } from './fields.ts';
import { layerGroups } from './groups.ts';
import { headOf } from './head.tsx';
import { helpOf } from './help.ts';
import { bandsSection, endsSection } from './sec-bands.tsx';
import { heatSection } from './sec-common.tsx';
import { layersSection } from './sec-layers.tsx';
import { overhangSection, profilesSection, soffitSection } from './sec-roof.tsx';
import { edgeSection, kindSection, listSection, slopeSection } from './sec-slab.tsx';
import { refLineOf, refSection, wallPropsSection } from './sec-wall.tsx';
import { usePick } from './pick.ts';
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
  if ('bands' in t)
    return [
      layersSection(c),
      bandsSection(c, t),
      refSection(c, t),
      endsSection(c, t),
      heatSection(c),
      wallPropsSection(c, t),
    ];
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
  if (s.typeEditor && !types[s.typeEditor]) s.typeEditor = Object.keys(types)[0] ?? EMPTY_TAB[kind];
};

export function LayerShell({ s, kind }: { s: Session; kind: LayerKind }) {
  // Zpět v okně nevrátí nic staršího než jeho otevření (společná hranice s okny a dveřmi).
  useEffect(() => {
    openUndoScope(s, 'type-editor', () => s.typeEditor !== null);
  }, [s]);
  const [drafts, setDraft] = useDrafts();
  const [dim, setDim] = useState<{ id: string; v: number } | null>(null);
  const id = s.typeEditor ?? '';
  const m = s.model;
  const t = typesOf(m, kind)[id];
  const { band, layer: selected, select, setBand } = usePick(s, kind, id);
  const groups = useMemo(() => layerGroups(m, kind), [m, kind]);
  const defs = useMemo(() => (t ? numDefs(m, { kind, id, band }) : []), [m, kind, id, band]);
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
    const zone = tokens(d).find((x) => /^b\d+$/.test(x));
    if (zone) return setBand(Number(zone.slice(1)) - 1);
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
      help={ctx ? helpOf(shown, kind, compositionOf(shown, ctx)?.layers ?? [], id) : {}}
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
