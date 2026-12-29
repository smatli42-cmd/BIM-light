// Úroveň podhledu nástrojem Výběr (návrh podhledů P3, maketa): u vybraného podhledu klik do plochy úroveň otevře, tah
// otevřené úrovně ji posune s přichycením ke stěně a na osu, rohy vlastního tvaru jdou táhnout, šipky posouvají.
import {
  boxOf,
  boxPoints,
  ceilingsOver,
  ringBox,
  type CeilingRing,
  findRoof,
  findSlab,
  isBoxRing,
  levelAt,
  levelOutlines,
  snapLevelBox,
  solvedCeiling,
  tablesUnder,
  BASE_LEVEL,
  type CeilingSolved,
  type Id,
  type LevelBox,
  type LevelSnap,
  type Model,
  type Vec2,
} from '@bim-light/core';
import { openEdge } from '../../../session/ceiling-edge.ts';
import { openLevel, openLevelPage, ownLevelPage } from '../../../session/ceiling-level.ts';
import { escapeWords } from '../../../session/ceiling-words.ts';
import type { Session } from '../../../session/session.ts';
import type { SlabGripView } from '../../hits.ts';
import type { Mode } from '../../mode.ts';
import { deltaFields, trackerMm } from '../../tracker-fields.ts';
import type { KeyInfo, Overlay, PointerInfo, TrackerField } from '../../types.ts';
import { fixtureUnder } from './electro-ops.ts';
import { closeEdge, edgeAt, withOpenEdge } from './edge-ops.ts';
import { ClickOrDrag, typedText } from './click-or-drag.ts';

/** Vlastní tvar úrovně; pás po obvodu ho nemá. */
function levelRing(m: Model, ceilingId: Id, levelId: Id): CeilingRing | null {
  const shape = m.ceilings[ceilingId]?.levels?.find((l) => l.id === levelId)?.shape;
  return shape?.kind === 'own' ? shape : null;
}
export const levelPoints = (m: Model, ceilingId: Id, levelId: Id): readonly Vec2[] =>
  levelRing(m, ceilingId, levelId)?.points ?? [];

const toBox = (b: LevelBox, v: Vec2): LevelBox => ({
  x0: b.x0 + v.x,
  y0: b.y0 + v.y,
  x1: b.x1 + v.x,
  y1: b.y1 + v.y,
});

const tenth = (v: number) => Math.round(v * 10) / 10;

/** Tah otevřené úrovně: stěna, osa místnosti a osa stolu ji přichytí, Alt přichycení vypne, Shift drží osu tahu. */
export class LevelMoveMode extends ClickOrDrag {
  readonly hint = 'Pusťte úroveň na nové místo (chytá se ke stěně a na osu; Alt vypne, číslo = vzdálenost).';
  private readonly from: Vec2;
  private readonly box: LevelBox;
  private vector: Vec2 = { x: 0, y: 0 };
  private snapped: LevelSnap | null = null;

  constructor(
    s: Session,
    private readonly solved: CeilingSolved,
    private readonly levelId: Id,
    ring: CeilingRing,
    start: PointerInfo,
  ) {
    super(s, start, true);
    this.from = start.world;
    this.box = ringBox(ring);
  }

  protected update(p: PointerInfo) {
    this.last = p;
    const raw = { x: p.world.x - this.from.x, y: p.world.y - this.from.y };
    const v = !p.shift ? raw : Math.abs(raw.x) > Math.abs(raw.y) ? { ...raw, y: 0 } : { ...raw, x: 0 };
    this.snapped = null;
    if (this.typedValue() !== null) this.vector = this.byNumber({ x: 0, y: 0 }, v);
    else if (p.alt) this.vector = v;
    else {
      const r = snapLevelBox(this.solved, tablesUnder(this.s.model, this.solved), toBox(this.box, v));
      this.snapped = r;
      const at = { x: r.box.x0 - this.box.x0, y: r.box.y0 - this.box.y0 };
      this.vector = !p.shift ? at : v.y === 0 ? { ...at, y: 0 } : { ...at, x: 0 };
    }
  }

  private get params() {
    // Desetiny milimetru: poloha z myši nenese do dat zaokrouhlovací šum.
    const vector = { x: tenth(this.vector.x), y: tenth(this.vector.y) };
    return { ceilingId: this.solved.ceiling.id, levelId: this.levelId, vector };
  }

  protected finish() {
    this.done();
    if (Math.hypot(this.vector.x, this.vector.y) > 0.5) this.s.run('ceiling.moveLevel', this.params);
  }

  tracker(): TrackerField[] {
    const d = Math.hypot(this.vector.x, this.vector.y);
    return [
      { label: 'Posun', value: typedText(this.s, trackerMm(d)), active: true },
      ...deltaFields({ x: 0, y: 0 }, this.vector),
    ];
  }

  overlay(): Overlay {
    const b = toBox(this.box, this.vector);
    const { guides = [], label = null } = this.snapped ?? {};
    return {
      previewModel: this.s.editor.preview('ceiling.moveLevel', this.params),
      guides,
      snap: label ? { point: { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 }, label } : null,
    };
  }
}

export interface LevelPress {
  /** Tah stisknuté úrovně; null = netáhne se (jiná než otevřená, pás, základní). */
  readonly drag: Mode | null;
  readonly click: () => void;
}

/** Je pod kurzorem něco nakresleného, co má před základní plochou podhledu přednost? */
const drawn = (s: Session, ids: readonly Id[]) =>
  ids.some((id) => !s.model.ceilings[id] && !findSlab(s.model, id) && !findRoof(s.model, id));

/** Pohled na strop: podhled je tu to hlavní, první klik do jeho plochy otevře rovnou úroveň nebo hranu (maketa). */
function inStrop(s: Session, p: Vec2, own: Id | null): Id | null {
  if (s.view.kind !== 'ceiling') return null;
  const here = ceilingsOver(s.model, s.view, p);
  return own && here.includes(own) ? own : (here[0] ?? null);
}

/** Stisk do plochy vybraného podhledu; null = patří něčemu jinému. */
export function levelPress(s: Session, p: PointerInfo, under: () => readonly Id[]): LevelPress | null {
  if (p.button !== 0 || p.shift || s.screen.isolate) return null;
  const own = s.selection.sole('ceilingIds');
  const id = inStrop(s, p.world, own) ?? own;
  const solved = id ? solvedCeiling(s.model, id) : undefined;
  if (!id || !solved) return null;
  // Zařízení v podhledu leží nad plochou úrovně: klik patří jemu.
  if (fixtureUnder(s, p)) return null;
  const levelId = levelAt(solved, p.world);
  const edge = edgeAt(s, solved, p.world);
  if (!levelId && !edge) return null;
  if (levelId === BASE_LEVEL && !edge && drawn(s, under())) return null;
  const ring = levelId && levelRing(s.model, id, levelId);
  const open = ownLevelPage(s)?.levelId === levelId;
  return {
    drag: open && levelId && ring ? new LevelMoveMode(s, solved, levelId, ring, p) : null,
    click: () => {
      if (id !== own) s.selection.only('ceilingIds', [id]);
      if (edge) openEdge(s, edge);
      else openLevel(s, id, levelId);
    },
  };
}

const ARROWS: Readonly<Record<string, Vec2>> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: 1 },
  ArrowDown: { x: 0, y: -1 },
};

/** Šipky posunou otevřenou úroveň o 10 mm, se Shiftem 100, s Ctrl 1 000 (jako ostatní prvky). */
export function nudgeLevel(s: Session, k: KeyInfo): boolean {
  const dir = ARROWS[k.key];
  const page = ownLevelPage(s);
  if (!dir || !page || !levelPoints(s.model, page.ceilingId, page.levelId).length) return false;
  const step = k.ctrl ? 1000 : k.shift ? 100 : 10;
  s.run('ceiling.moveLevel', { ...page, vector: { x: dir.x * step, y: dir.y * step } });
  return true;
}

/** Esc nejdřív zavře úroveň, hranu nebo stránku Popsat slovy, celý podhled zůstane vybraný. */
export function closeLevel(s: Session): boolean {
  if (closeEdge(s)) return true;
  const page = openLevelPage(s);
  if (page) openLevel(s, page.ceilingId, null);
  return !!page || escapeWords(s);
}

/** Otevřená úroveň je v půdorysu podbarvená, otevřená hrana zvýrazněná. */
export function withOpenLevel(s: Session, plain: Overlay): Overlay {
  const o = withOpenEdge(s, plain);
  const page = openLevelPage(s);
  const solved = page && solvedCeiling(s.model, page.ceilingId);
  if (!page || !solved) return o;
  return { ...o, ghosts: [...(o.ghosts ?? []), ...levelOutlines(solved, page.levelId)] };
}

const KEY = '/';
const refOf = (id: Id): readonly [Id, Id] => {
  const [ceilingId = '', levelId = ''] = id.split(KEY);
  return [ceilingId, levelId];
};

/** Rohy tvaru otevřené úrovně (id úchopu = podhled/úroveň). */
export function levelGripViews(s: Session, corner: (o: readonly Vec2[], i: number) => boolean) {
  const page = ownLevelPage(s);
  if (!page) return null;
  const pts = levelPoints(s.model, page.ceilingId, page.levelId);
  return pts.flatMap((q, index): SlabGripView[] =>
    corner(pts, index)
      ? [
          {
            kind: 'ceilingLevel',
            id: `${page.ceilingId}${KEY}${page.levelId}`,
            index,
            end: 'vertex',
            at: s.viewport.toScreen(q),
          },
        ]
      : [],
  );
}

/** Obrys s přetaženým rohem: roh obdélníku mění rozměr, obdélník zůstane; jinak se pohne jen ten bod. */
export function reshaped(pts: readonly Vec2[], index: number, point: Vec2): Vec2[] {
  const opposite = pts[(index + 2) % 4];
  if (isBoxRing(pts) && opposite) return boxPoints(boxOf([opposite, point]));
  return pts.map((q, i) => (i === index ? point : q));
}

export const LEVEL_OPS = {
  ids: (): Id[] => [],
  select: (s: Session, id: Id) => openLevel(s, ...refOf(id)),
  toggle: () => undefined,
  move: (): Model | null => null,
  vertex: (s: Session, id: Id, index: number, point: Vec2, preview: boolean): Model | null => {
    const [ceilingId, levelId] = refOf(id);
    const points = reshaped(levelPoints(s.model, ceilingId, levelId), index, point);
    const shape = levelRing(s.model, ceilingId, levelId);
    const p = { ceilingId, levelId, points, ...(shape?.bulges && { bulges: shape.bulges }) };
    return preview ? s.editor.preview('ceiling.updateLevel', p) : (s.run('ceiling.updateLevel', p), null);
  },
  outline: (m: Model, id: Id): readonly Vec2[] => levelPoints(m, ...refOf(id)),
};
