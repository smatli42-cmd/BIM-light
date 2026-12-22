// Editor typů – Okna a dveře ve variantě A (docs/maketa-editor-typu.md, přepínač ?flags=editor-typu-okna): data
// pro kostru okna (shell/) z typů projektu. Každá změna = příkaz registru se Zpět (základ 6).
import { nextMark, windowTypeInstanceIds, type Model, type WindowType } from '@bim-light/core';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { selectedIds, selectIds } from '../../../session/groups.ts';
import { openUndoScope } from '../../../session/history.ts';
import type { Session } from '../../../session/session.ts';
import { windowUi } from '../../../session/window-state.ts';
import { mm } from '../../field-picture/drawing.ts';
import { useDrafts, type Drafts } from '../../field-picture/FieldScope.tsx';
import { panelStore } from '../../field-picture/panel-memory.ts';
import { axonometry } from '../../window-picture/axo.ts';
import { elevation, miniature } from '../../window-picture/elev.ts';
import { plan } from '../../window-picture/plan.ts';
import { roofSection } from '../../window-picture/roof-section.ts';
import { section } from '../../window-picture/section.ts';
import type { HeadProps } from '../shell/ShellHead.tsx';
import { TypeShell } from '../shell/TypeShell.tsx';
import type { DimField, TypeGroup, TypeRow, TypeSection, TypeView } from '../shell/types.ts';
import { WINDOWS_TAB } from '../WindowTypes.tsx';
import type { TypeCtx } from './controls.tsx';
import { fieldName, labelOf, NUM_IDS, numDef, numOfDim, type NumId, type Patch } from './fields.ts';
import { HELP } from './help.ts';
import { gridSection } from './sec-grid.tsx';
import { hardwareSection, propsSection } from './sec-hardware.tsx';
import { liningSection, mountSection } from './sec-roof.tsx';
import { frameSection, sizeSection } from './sec-size.tsx';
import { lintelSection, placeSection, sillsSection } from './sec-wall.tsx';
import { TemplateMenu } from './TemplateMenu.tsx';

const memory = panelStore('editor-typu-okna', { open: ['dims'], tab: 'el' });

/** Sekce typu v pořadí, jak je architekt mění (oddíl 1 návrhu). */
export function windowSections(c: TypeCtx): TypeSection[] {
  const start = [sizeSection(c), gridSection(c), frameSection(c)];
  const end = [hardwareSection(c), propsSection(c)];
  const r = c.t.roof;
  if (r) return [...start, mountSection(c, r), liningSection(c, r), ...end];
  if (c.t.kind === 'door') return [...start, placeSection(c), lintelSection(c), ...end];
  return [...start, placeSection(c), sillsSection(c), lintelSection(c), ...end];
}

function windowViews(t: WindowType): TypeView[] {
  const el: TypeView = { id: 'el', label: 'Pohled', draw: (z, out) => elevation(t, z, out) };
  const d3: TypeView = { id: 'd3', label: '3D', draw: (z, out) => axonometry(t, z, out) };
  if (t.roof) return [el, { id: 'sc', label: 'Řez', draw: (z) => roofSection(t, z) }, d3];
  return [
    el,
    { id: 'pl', label: 'Půdorys', draw: (z) => plan(t, z) },
    { id: 'sc', label: 'Řez', draw: (z) => section(t, z) },
    d3,
  ];
}

const GROUPS: readonly (readonly [string, string, string, (t: WindowType) => boolean])[] = [
  ['window', 'Okna', 'Okna', (t) => t.kind === 'window' && !t.roof],
  ['roof', 'Střešní okna', 'Střešní', (t) => !!t.roof],
  ['door', 'Dveře', 'Dveře', (t) => t.kind === 'door'],
];

const thumbs = new WeakMap<WindowType, string>();
function thumbOf(t: WindowType): string {
  const known = thumbs.get(t);
  if (known) return known;
  const svg = miniature(t, 34, 34);
  thumbs.set(t, svg);
  return svg;
}

/** Typy projektu do seznamu; střešní okno ukazuje rozměr rámu (podle kódu), ostatní otvor. */
export function windowGroups(m: Model): TypeGroup[] {
  const types = Object.values(m.windowTypes).sort((a, b) =>
    a.mark.localeCompare(b.mark, 'cs', { numeric: true }),
  );
  const row = (t: WindowType): TypeRow => {
    const less = t.roof ? 2 * t.joint : 0;
    return {
      id: t.id,
      mark: t.mark,
      name: t.name,
      size: `${mm(t.width - less)} × ${mm(t.height - less)}`,
      count: windowTypeInstanceIds(m, t.id).length,
      thumb: thumbOf(t),
    };
  };
  return GROUPS.map(([id, title, chip, own]) => ({ id, title, chip, rows: types.filter(own).map(row) }));
}

/** Typ s rozepsanými hodnotami: zkušební běh stejného příkazu; nepovolená hodnota se neukáže. */
export function drafted(s: Session, t: WindowType, drafts: Drafts): WindowType {
  return NUM_IDS.reduce((now, id) => {
    const v = drafts[fieldName(id)];
    if (v === undefined) return now;
    const m = s.editor.preview('windowType.update', { typeId: t.id, ...numDef(id).patch(v, t) });
    return m?.windowTypes[t.id] ?? now;
  }, t);
}

function headOf(s: Session, t: WindowType, set: (p: Patch) => void): HeadProps {
  const all = windowTypeInstanceIds(s.model, t.id);
  const own = new Set(all);
  const picked = selectedIds(s).filter((id) => own.has(id));
  const open = (id: string | undefined) => {
    if (id) s.typeEditor = id;
    s.changed();
  };
  const copy = (openingIds: string[]) => {
    const r = s.run('windowType.duplicate', { typeId: t.id, ...(openingIds.length ? { openingIds } : {}) });
    if (r.ok) open(r.created[0]);
  };
  return {
    mark: t.mark,
    name: t.name,
    count: all.length,
    picked: picked.length,
    copyMark: nextMark(s.model, t.kind),
    onMark: (mark) => set({ mark }),
    onName: (name) => set({ name }),
    onDuplicate: () => copy([]),
    onDelete: () => remove(s, t),
    onPick: () => (selectIds(s, all), s.changed()),
    onCopy: (assign) => copy(assign ? picked : []),
  };
}

/** Smaže typ a otevře souseda v seznamu. */
function remove(s: Session, t: WindowType) {
  const ids = windowGroups(s.model).flatMap((g) => g.rows.map((r) => r.id));
  const at = ids.indexOf(t.id);
  if (!s.run('windowType.delete', { typeId: t.id }).ok) return;
  s.typeEditor = ids[at + 1] ?? ids[at - 1] ?? WINDOWS_TAB;
  s.changed();
}

/** Po Zpět / Znovu mohl otevřený typ zmizet: zůstat u oken a dveří. */
export function keepWindowType(s: Session) {
  if (s.typeEditor && s.typeEditor !== WINDOWS_TAB && !s.model.windowTypes[s.typeEditor])
    s.typeEditor = Object.keys(s.model.windowTypes)[0] ?? WINDOWS_TAB;
}

function dimField(d: string, t: WindowType, set: (p: Patch) => void): DimField | null {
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

export function WindowShell({ s }: { s: Session }) {
  // Zpět v okně nevrátí nic staršího než jeho otevření; návrat z grafického editoru hranici drží.
  useEffect(() => {
    openUndoScope(s, 'type-editor', () => s.typeEditor !== null || !!windowUi(s).editor?.back);
  }, [s]);
  const [drafts, setDraft] = useDrafts();
  // Hodnota psaná do kóty; psaní v poli sem nesmí – pole by ji bralo jako už uloženou a nezapsalo ji.
  const [dim, setDim] = useState<{ id: string; v: number } | null>(null);
  const t = s.typeEditor ? s.model.windowTypes[s.typeEditor] : undefined;
  const groups = useMemo(() => windowGroups(s.model), [s.model]);
  const shown = t ? drafted(s, t, drafts) : undefined;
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
      views={shown ? windowViews(shown) : []}
      sided={['el', 'd3']}
      help={HELP}
      field={(d) => (t ? dimField(d, t, set) : null)}
      onDraft={setDraft}
      onDim={(id, v) => setDim(v === null ? null : { id, v })}
      sections={t ? windowSections({ s, t, set, typed }) : []}
      memory={memory}
      empty="Projekt zatím nemá okna ani dveře – vytvoř typ tlačítkem Nový."
    />
  );
}
