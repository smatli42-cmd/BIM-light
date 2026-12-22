// Editor typů – Okna a dveře ve variantě A (docs/maketa-editor-typu.md): data
// pro kostru okna (shell/) z typů projektu. Každá změna = příkaz registru se Zpět (základ 6).
import type { GridPath, WindowType } from '@bim-light/core';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { flag } from '../../../flags.ts';
import { openUndoScope } from '../../../session/history.ts';
import type { Session } from '../../../session/session.ts';
import { windowUi } from '../../../session/window-state.ts';
import { useDrafts, type Drafts } from '../../field-picture/FieldScope.tsx';
import { panelStore } from '../../field-picture/panel-memory.ts';
import { axonometry } from '../../window-picture/axo.ts';
import { elevation } from '../../window-picture/elev.ts';
import { plan } from '../../window-picture/plan.ts';
import { roofSection } from '../../window-picture/roof-section.ts';
import { section } from '../../window-picture/section.ts';
import { TypeShell } from '../shell/TypeShell.tsx';
import type { DimField, StageTools, TypeSection, TypeView } from '../shell/types.ts';
import type { TypeCtx } from './controls.tsx';
import { fieldName, labelOf, NUM_IDS, numDef, numOfDim, type NumId, type Patch } from './fields.ts';
import { HELP } from './help.ts';
import { cellOf } from './grid/cell-field.ts';
import { GridOverlay } from './grid/Overlay.tsx';
import { gridEditSection } from './grid/section.tsx';
import { useGridEdit, type GridDraft, type GridEdit } from './grid/state.ts';
import { GRID_HINT, GridTools } from './grid/Tools.tsx';
import { gridSection } from './sec-grid.tsx';
import { hardwareSection, propsSection } from './sec-hardware.tsx';
import { liningSection, mountSection } from './sec-roof.tsx';
import { frameSection, sizeSection } from './sec-size.tsx';
import { lintelSection, placeSection, sillsSection } from './sec-wall.tsx';
import { TemplateMenu } from './TemplateMenu.tsx';
import { headOf } from './type-actions.ts';
import { windowGroups } from './type-rows.ts';

const memory = panelStore('editor-typu-okna', { open: ['dims'], tab: 'el' });

/** Sekce typu v pořadí, jak je architekt mění (oddíl 1 návrhu). */
export function windowSections(c: TypeCtx, g: GridEdit | null): TypeSection[] {
  const start = [sizeSection(c), g ? gridEditSection(c, g) : gridSection(c), frameSection(c)];
  const end = [hardwareSection(c), propsSection(c)];
  const r = c.t.roof;
  if (r) return [...start, mountSection(c, r), liningSection(c, r), ...end];
  if (c.t.kind === 'door') return [...start, placeSection(c), lintelSection(c), ...end];
  return [...start, placeSection(c), sillsSection(c), lintelSection(c), ...end];
}

/** `path` = vybrané pole členění: kótuje se dělení, ve kterém leží. */
function windowViews(t: WindowType, path: GridPath | null): TypeView[] {
  const el: TypeView = {
    id: 'el',
    label: 'Pohled',
    state: path?.join() ?? '',
    draw: (z, out) => elevation(t, z, out, path),
  };
  const d3: TypeView = {
    id: 'd3',
    label: '3D',
    draw: (z, out, turn) => axonometry(t, z, out, turn),
    turns: path !== null,
  };
  if (t.roof) return [el, { id: 'sc', label: 'Řez', draw: (z) => roofSection(t, z) }, d3];
  return [
    el,
    { id: 'pl', label: 'Půdorys', draw: (z) => plan(t, z) },
    { id: 'sc', label: 'Řez', draw: (z) => section(t, z) },
    d3,
  ];
}

type Command = readonly [name: string, params: object];

/** Příkaz, kterým by se rozepsaná hodnota pole zapsala. */
function draftCommand(t: WindowType, name: string, v: number): Command | null {
  const id = NUM_IDS.find((x) => fieldName(x) === name);
  if (id) return ['update', numDef(id).patch(v, t)];
  const cell = cellOf(t, name);
  return cell && ['setSplit', cell.params(v)];
}

/**
 * Typ s rozepsanými hodnotami a rozdělaným tahem dělení: zkušební běh stejných příkazů; nepovolená hodnota se
 * neukáže.
 */
export function drafted(
  s: Session,
  t: WindowType,
  drafts: Drafts,
  drag: GridDraft | null = null,
): WindowType {
  const typed = Object.entries(drafts).map(([name, v]) => draftCommand(t, name, v));
  const all = [...typed, drag && (['setSplit', drag] as const)].filter((x) => x !== null);
  return all.reduce(
    (now, [name, p]) =>
      s.editor.preview(`windowType.${name}`, { typeId: t.id, ...p })?.windowTypes[t.id] ?? now,
    t,
  );
}

function dimField(s: Session, d: string, t: WindowType, set: (p: Patch) => void): DimField | null {
  const cell = flag('editor-typu-okna-2') ? cellOf(t, d) : null;
  if (cell)
    return {
      id: cell.id,
      label: 'Velikost dílu – krajní od okraje otvoru, vnitřní osa k ose',
      unit: 'mm',
      value: cell.shown,
      onSet: (v) => void s.run('windowType.setSplit', { typeId: t.id, ...cell.params(v) }),
    };
  const id = numOfDim(d);
  if (!id) return null;
  const f = numDef(id);
  return {
    id: fieldName(id),
    label: HELP[f.k]?.[0] ?? labelOf(id, t),
    unit: f.unit ?? 'mm',
    value: f.get(t),
    onSet: (v) => set(f.patch(v, t)),
  };
}

/** Nástroje členění v náhledu, dokud je otevřená jeho sekce. */
const gridTools = (s: Session, t: WindowType, shown: WindowType, g: GridEdit): StageTools => ({
  section: 'grid',
  view: 'el',
  bar: () => <GridTools g={g} />,
  layer: (size, outside) => (
    <GridOverlay key={t.id} s={s} t={t} shown={shown} g={g} size={size} outside={outside} />
  ),
  hint: GRID_HINT,
  from: t.roof ? 'kolmo na střechu' : undefined,
});

/** Sekce vyžádaná odjinud (dvojklik na okno, AI) se otevře místo naposledy otevřené. */
function openRequested(s: Session) {
  const ui = windowUi(s);
  if (!ui.section) return;
  memory.only(ui.section);
  memory.setTab('el');
  ui.section = null;
}

export function WindowShell({ s }: { s: Session }) {
  openRequested(s);
  // Zpět v okně nevrátí nic staršího než jeho otevření; návrat z grafického editoru hranici drží.
  useEffect(() => {
    openUndoScope(s, 'type-editor', () => s.typeEditor !== null || !!windowUi(s).editor?.back);
  }, [s]);
  const [drafts, setDraft] = useDrafts();
  // Hodnota psaná do kóty; psaní v poli sem nesmí – pole by ji bralo jako už uloženou a nezapsalo ji.
  const [dim, setDim] = useState<{ id: string; v: number } | null>(null);
  const t = s.typeEditor ? s.model.windowTypes[s.typeEditor] : undefined;
  const grid = useGridEdit(t);
  const g = flag('editor-typu-okna-2') ? grid : null;
  const groups = useMemo(() => windowGroups(s.model), [s.model]);
  const shown = t ? drafted(s, t, drafts, grid.draft) : undefined;
  const set = (patch: Patch) => void (t && s.run('windowType.update', { typeId: t.id, ...patch }));
  const typed = (id: NumId) => (dim?.id === fieldName(id) ? dim.v : undefined);
  const create = (close: () => void) => (
    <TemplateMenu
      onPick={(template) => {
        close();
        const r = s.run('windowType.create', { template });
        if (r.ok) s.typeEditor = r.created[0] ?? s.typeEditor;
        s.changed();
      }}
    />
  );
  return (
    <TypeShell
      groups={groups}
      current={t?.id ?? null}
      onOpen={(id) => ((s.typeEditor = id), s.changed())}
      create={create}
      head={t ? headOf(s, t, set) : null}
      subject={shown ?? s}
      views={shown ? windowViews(shown, g && grid.path) : []}
      sided={['el', 'd3']}
      help={HELP}
      field={(d) => (t ? dimField(s, d, t, set) : null)}
      onDraft={setDraft}
      onDim={(id, v) => setDim(v === null ? null : { id, v })}
      sections={t ? windowSections({ s, t, set, typed, dim }, g) : []}
      memory={memory}
      onSection={(id) => (windowUi(s).gridOpen = id === 'grid')}
      tools={t && shown && g ? gridTools(s, t, shown, g) : null}
      empty="Projekt zatím nemá okna ani dveře – vytvoř typ tlačítkem Nový."
    />
  );
}
