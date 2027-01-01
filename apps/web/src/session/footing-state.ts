// Nástroj Základy (Z1, Z2, maketa N1 a N2): výchozí nastavení nového pasu a patky a rozpracované okno Založit pod stěnami.
// Stav rozhraní mimo model, jeden na session; model mění jen příkazy footing.create a foundation.createUnderWalls.
import { plainText } from './plain-text.ts';
import {
  BURIED_WHY,
  DEFAULT_FOOTING_BOTTOM,
  DEFAULT_FOOTING_KEY,
  DEFAULT_LINE_WIDTH,
  DEFAULT_PAD_KEY,
  footingCandidates,
  footingTypeOption,
  hasBaseSlab,
  workingViewOf,
  type FootingAxis,
  type FootingCandidate,
  type FootingSolved,
  type FootingTop,
  type Id,
  type Model,
  type Path,
  type Vec2,
} from '@bim-light/core';
import { addedFootings, addedOutlines } from './footing-outlines.ts';
import type { Session } from './session.ts';
import { openInActive } from './windows.ts';

/** Jak se zakládá: klikem na stěnu (na volném místě začne čára), nebo jen volnou čarou. */
export type FootingMethod = 'wall' | 'line';

export interface FootingDefaults {
  method: FootingMethod;
  /** Šířka zdi nad pasem kresleným čarou (mm). */
  lineWidth: number;
  /** Id typu projektu, nebo klíč knihovny. */
  typeRef: string;
  /** null = podle typu. */
  axis: FootingAxis | null;
  offset: number;
  /** Přesah volného konce; null = podle typu. */
  extension: number | null;
  /** null = podle typu. */
  top: FootingTop | null;
  /** Základová spára od podlahy podlaží (mm). */
  bottom: number;
}

const defaults = new WeakMap<Session, FootingDefaults>();

export function footingDefaults(s: Session): FootingDefaults {
  let d = defaults.get(s);
  if (!d) {
    d = {
      method: 'wall',
      lineWidth: DEFAULT_LINE_WIDTH,
      typeRef: DEFAULT_FOOTING_KEY,
      axis: null,
      offset: 0,
      extension: null,
      top: null,
      bottom: DEFAULT_FOOTING_BOTTOM,
    };
    defaults.set(s, d);
  }
  return d;
}

/** Typ nových pasů (klíč knihovny po prvním založení ukazuje na typ projektu). */
export const newFootingType = (s: Session) => footingTypeOption(s.model, footingDefaults(s).typeRef);

const placeParams = (d: FootingDefaults) => ({
  ...(d.top && { top: { ...d.top } }),
  bottom: d.bottom,
  ...(d.axis && { axis: d.axis }),
  ...(d.offset && { offset: d.offset }),
  ...(d.extension !== null && { extension: d.extension }),
});

/** Horní líc nových pasů: vlastní volba, jinak podle typu. */
export const newFootingTop = (s: Session): FootingTop =>
  footingDefaults(s).top ?? { at: newFootingType(s)?.top ?? 'slab', offset: 0 };

/** Parametry footing.create pro jednu stěnu. */
export const footingParams = (s: Session, wallId: Id) => ({
  wallId,
  typeId: newFootingType(s)?.ref ?? DEFAULT_FOOTING_KEY,
  ...placeParams(footingDefaults(s)),
  status: s.options.newStatus,
});

/** Parametry footing.create pro samostatný pas po čáře; horní líc bez vlastní volby určí jádro podle místa. */
export function lineParams(s: Session, path: Path) {
  const { wallId: _w, ...rest } = footingParams(s, '');
  return { storeyId: s.storeyId, path, width: footingDefaults(s).lineWidth, ...rest };
}

/** Nástroj Patka: typ a natočení samostatné patky. */
export interface PadDefaults {
  typeRef: string;
  angle: number;
}
const pads = new WeakMap<Session, PadDefaults>();

export function padDefaults(s: Session): PadDefaults {
  const d = pads.get(s) ?? { typeRef: DEFAULT_PAD_KEY, angle: 0 };
  pads.set(s, d);
  return d;
}

export const newPadType = (s: Session) => footingTypeOption(s.model, padDefaults(s).typeRef, 'pad');

/** Parametry footing.create pro patku pod sloupkem, nebo samostatnou v bodě. */
export function padParams(s: Session, at: { readonly postId: Id } | { readonly at: Vec2 }) {
  const typeId = newPadType(s)?.ref ?? DEFAULT_PAD_KEY;
  const { angle } = padDefaults(s);
  const status = s.options.newStatus;
  return 'at' in at
    ? { storeyId: s.storeyId, ...at, typeId, status, ...(angle && { angle }) }
    : { ...at, typeId, status };
}

/** Rozpracované okno Založit pod stěnami. */
export interface UnderWalls {
  readonly storeyId: Id;
  readonly picked: Set<Id>;
  /** Typ jednotlivých stěn; chybí = typ z info boxu. */
  readonly types: Map<Id, string>;
  slab: boolean;
  /** Vybírá se klikáním v půdorysu. */
  picking: boolean;
  /** Stěny pod myší (řádek okna, nebo stěna v půdorysu). */
  hover: readonly Id[];
}

const dialogs = new WeakMap<Session, UnderWalls>();

/** Otevřené okno; přepnutím na jiný nástroj se zavře. */
export function underWalls(s: Session): UnderWalls | null {
  const u = dialogs.get(s);
  if (u && s.tool.id !== 'footing') dialogs.delete(s);
  return dialogs.get(s) ?? null;
}

/** Podlaží, které se zakládá: aktivní, když na něm nosné stěny bez základu jsou, jinak nejnižší. */
function targetStorey(m: Model, active: Id): Id | null {
  if (footingCandidates(m, active)?.bearing.length) return active;
  return footingCandidates(m)?.storeyId ?? null;
}

export function openUnderWalls(s: Session) {
  const storeyId = targetStorey(s.model, s.storeyId);
  if (!storeyId) return s.toast('V projektu není nosná stěna, pod kterou by šlo založit.', 'bad');
  const view = workingViewOf(s.model, storeyId);
  // Stěny jsou vidět v půdorysu podlaží, ne v půdorysu základů.
  if (view && (s.storeyId !== storeyId || s.view.kind === 'foundation')) openInActive(s, view.id);
  s.setTool('footing');
  s.selection.clear();
  dialogs.set(s, {
    storeyId,
    picked: new Set(footingCandidates(s.model, storeyId)?.bearing.map((c) => c.wallId)),
    types: new Map(),
    slab: true,
    picking: false,
    hover: [],
  });
  s.changed();
}

export function closeUnderWalls(s: Session) {
  dialogs.delete(s);
  s.changed();
}

/** Stěny okna: nosné po jedné, ostatní seskupené podle typu („Příčka 135 · 6 stěn“). */
export interface WallRow {
  readonly key: string;
  readonly name: string;
  readonly place: string;
  readonly walls: readonly FootingCandidate[];
  readonly bearing: boolean;
}

/** Jméno typu s tloušťkou, když ji název sám neříká. */
export const wallTitle = (c: Pick<FootingCandidate, 'typeName' | 'thickness'>): string =>
  c.typeName.includes(String(c.thickness)) ? c.typeName : `${c.typeName} ${c.thickness}`;

const wallCount = (n: number) => `${n} ${n === 1 ? 'stěna' : n < 5 ? 'stěny' : 'stěn'}`;

export function wallRows(m: Model, storeyId: Id): WallRow[] {
  const c = footingCandidates(m, storeyId);
  const groups = new Map<string, FootingCandidate[]>();
  for (const w of c?.others ?? []) {
    const name = wallTitle(w);
    groups.set(name, [...(groups.get(name) ?? []), w]);
  }
  return [
    ...(c?.bearing ?? []).map((w) => ({
      key: w.wallId,
      name: wallTitle(w),
      place: w.place,
      walls: [w],
      bearing: true,
    })),
    ...[...groups].map(([name, walls]) => ({
      key: name,
      name,
      place: wallCount(walls.length),
      walls,
      bearing: false,
    })),
  ];
}

/** Parametry foundation.createUnderWalls podle okna; null = nic zaškrtnutého. */
export function underWallsParams(s: Session, u: UnderWalls) {
  const c = footingCandidates(s.model, u.storeyId);
  const known = [...(c?.bearing ?? []), ...(c?.others ?? [])].filter((w) => u.picked.has(w.wallId));
  if (!known.length) return null;
  const { wallId: _w, typeId, ...rest } = footingParams(s, '');
  return {
    storeyId: u.storeyId,
    walls: known.map((w) => ({ wallId: w.wallId, typeId: u.types.get(w.wallId) ?? typeId })),
    slab: u.slab && !hasBaseSlab(s.model, u.storeyId),
    ...rest,
  };
}

/** Pasy, které by příkaz založil. Náhled příkazu i výpočet základů si pamatuje jádro, ptát se jde při každém pohybu. */
export function plannedFootings(s: Session, command: string, params: object | null): FootingSolved[] {
  const preview = params && s.editor.preview(command, params);
  return preview ? addedFootings(s.model, preview) : [];
}

/** Stěny, které příkaz přeskočí (pas by neměl vlastní tvar), a hláška, když nevznikne nic. */
export interface SkippedWalls {
  readonly ids: ReadonlySet<Id>;
  readonly message: string | null;
}
const NONE: SkippedWalls = { ids: new Set(), message: null };
const skipped = new WeakMap<Model, { key: string; value: SkippedWalls }>();

/** Zkouška příkazu nanečisto; drží se podle modelu a parametrů, okno se ptá při každém pohybu myši. */
export function skippedWalls(s: Session, params: ReturnType<typeof underWallsParams>): SkippedWalls {
  if (!params || plannedFootings(s, 'foundation.createUnderWalls', params).length === params.walls.length)
    return NONE;
  const key = JSON.stringify(params);
  const known = skipped.get(s.model);
  if (known?.key === key) return known.value;
  const { result } = s.editor.dryRun('foundation.createUnderWalls', params);
  const all = params.walls.map((w) => w.wallId);
  const value: SkippedWalls = result.ok
    ? { ids: new Set(result.output?.['skippedWallIds'] as readonly Id[]), message: null }
    : {
        ids: new Set(result.error.message.includes(BURIED_WHY) ? all : []),
        message: plainText(result.error.message),
      };
  skipped.set(s.model, { key, value });
  return value;
}

/** Obrysy těchto pasů pro náhled v půdorysu. */
export function plannedOutlines(s: Session, command: string, params: object | null): Vec2[][] {
  const preview = params && s.editor.preview(command, params);
  return preview ? addedOutlines(s.model, preview) : [];
}

/** Založí podle okna, zavře ho a otevře půdorys základů – v půdorysu podlaží se základy nekreslí. */
export function createUnderWalls(s: Session, u: UnderWalls) {
  const params = underWallsParams(s, u);
  if (!params) return;
  const r = s.run('foundation.createUnderWalls', params);
  if (!r.ok) return;
  closeUnderWalls(s);
  s.setTool('select');
  openFoundationPlan(s, u.storeyId);
}

export function openFoundationPlan(s: Session, storeyId: Id) {
  const v = Object.values(s.model.views).find((x) => x.kind === 'foundation' && x.storeyId === storeyId);
  if (v) openInActive(s, v.id);
}
