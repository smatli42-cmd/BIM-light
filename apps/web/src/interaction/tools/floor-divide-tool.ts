// Dělit podlahu v půdorysu (D3b; Revit Split Face na podlaze, stejné ovládání jako Dělit ve výkresu obkladu):
// vybraná místnost, klik = čára svisle / vodorovně přes díl pod kurzorem (Shift = přes celou podlahu), šikmo
// dva body přes kreslicí motor (délka číslem, Tab úhel). Mezerník přepne směr. Přichycení: spáry dlažby, rohy
// místnosti, hrany dílů a okraje (jádro `snapOnPanel` na panelu podlahy v souřadnicích půdorysu), jinak
// přichytávání půdorysu (`s.snap`). Model mění jen příkaz covering.divide; po akci zpět Výběr.
import {
  divideParams,
  divideTargetBox,
  floorPlanPanel,
  snapOnPanel,
  type DraftShape,
  type Room,
  type RoomElevationPanel,
  type Vec2,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { DIVIDE_DIRS, type DivideDir } from '../../session/elevation-tools.ts';
import { divideHint } from '../../ui/room-elevation/region-hints.ts';
import { directionReach } from '../../session/direction-reach.ts';
import { polarPoint } from '../../ui/room-elevation/free-divide.ts';
import type { KeyInfo, Overlay, PointerInfo, Tool, TrackerField } from '../types.ts';
import { DraftEngine, type DraftHost, type DraftSnap } from './draft/draft-engine.ts';
import { snapLabel } from './wall-chain.ts';

const SNAP_PX = 10;

/** Přichycený bod: panel podlahy (osy zvlášť), jinak přichytávání půdorysu. */
interface Hit {
  readonly point: Vec2;
  readonly label: string | null;
  readonly guides: readonly (readonly [Vec2, Vec2])[];
}

export class FloorDivideTool implements Tool {
  readonly id = 'floorDivide';
  private at: Hit | null = null;
  private shift = false;
  private readonly engine: DraftEngine;

  constructor(private readonly s: Session) {
    const reach = () => directionReach(s.typed, s.viewport.px(1));
    const host: DraftHost = {
      s,
      owner: () => ({ storeyId: s.storeyId }),
      px: (n) => s.viewport.px(n),
      snap: (raw, from, _dir, _shift, alt): DraftSnap => {
        const h = this.snap(raw, alt);
        const point = from && !alt && !h.label ? polarPoint(from, h.point, reach()) : h.point;
        return { point, label: h.label, guides: h.guides };
      },
      commit: (shape) => this.commitFree(shape),
    };
    this.engine = new DraftEngine(host, 'line');
  }

  private get dir(): DivideDir {
    return this.s.floorDivideDir;
  }

  /** Vybraná místnost a její panel podlahy (null = nic k dělení). */
  private target(): { room: Room; panel: RoomElevationPanel } | null {
    const id = this.s.selection.singleRoom;
    const room = id ? this.s.model.rooms[id] : undefined;
    const panel = room ? floorPlanPanel(this.s.model, room) : null;
    return room && panel ? { room, panel } : null;
  }

  private snap(raw: Vec2, alt: boolean): Hit {
    const t = this.target();
    if (!t || alt) return { point: raw, label: null, guides: [] };
    const r = snapOnPanel(t.room, t.panel, raw, this.s.viewport.px(SNAP_PX));
    const label = [r.u?.label, r.v?.label].filter(Boolean).join(' × ');
    if (label) return { point: r.point, label, guides: [] };
    const p = this.s.snap(raw, { alt });
    return { point: p.point, label: p.snap ? snapLabel(p) : null, guides: p.guides };
  }

  hint(): string {
    if (!this.target())
      return 'Dělit podlahu: nejdřív vyber místnost s podlahou (klik na razítko). Esc konec.';
    return `Dělit podlahu – ${divideHint(this.dir, this.engine.points.length > 0)}`;
  }

  move(p: PointerInfo) {
    this.shift = p.shift;
    if (this.dir === 'free') return this.engine.move(p.world, false, p.alt);
    this.at = this.snap(p.world, p.alt);
  }

  down(p: PointerInfo) {
    if (p.button !== 0) return this.s.setTool('select');
    this.shift = p.shift;
    if (this.dir === 'free') return this.engine.down(p.world, 0, false, p.alt);
    const t = this.target();
    this.at = this.snap(p.world, p.alt);
    if (!t) return;
    const params = divideParams(t.room.id, t.panel, this.dir, this.at.point, { surface: p.shift });
    if (this.s.run('covering.divide', params).ok) this.s.setTool('select');
  }

  private commitFree(shape: DraftShape) {
    const t = this.target();
    if (shape.kind !== 'line' || !t) return;
    const base = divideParams(t.room.id, t.panel, 'v', shape.a, { surface: this.shift });
    const { at: _at, dir: _dir, ...face } = base;
    const pt = (q: Vec2) => ({ u: Math.round(q.x), v: Math.round(q.y) });
    if (this.s.run('covering.divide', { ...face, dir: 'free', a: pt(shape.a), b: pt(shape.b) }).ok)
      this.s.setTool('select');
  }

  up() {}

  key(k: KeyInfo): boolean {
    if (k.key === ' ') {
      const i = DIVIDE_DIRS.indexOf(this.dir);
      this.s.floorDivideDir = DIVIDE_DIRS[(i + 1) % DIVIDE_DIRS.length] ?? 'v';
      this.engine.escape();
      this.s.changed();
      return true;
    }
    return this.dir === 'free' ? this.engine.key(k) : false;
  }

  drawing = () => this.dir === 'free' && this.engine.drawing();

  escape(): boolean {
    if (this.dir !== 'free' || !this.engine.points.length) return false;
    this.engine.escape();
    return true;
  }

  tracker(): readonly TrackerField[] | null {
    return this.dir === 'free' ? this.engine.tracker() : null;
  }

  overlay(): Overlay {
    const t = this.target();
    const selected = t ? [t.room.id] : [];
    if (this.dir === 'free') {
      const e = this.engine;
      const sh = e.previewShape();
      const lines = sh?.kind === 'line' ? [[sh.a, sh.b] as const] : [];
      const snap = e.snapRes?.label && e.cur ? { point: e.cur, label: e.snapRes.label } : null;
      return { lines, snap, guides: e.snapRes?.guides ?? [], markers: e.points, selected };
    }
    const at = this.at;
    const b = t && at ? divideTargetBox(t.room, t.panel, at.point, this.shift) : null;
    if (!b || !at) return { selected };
    const v = this.dir === 'v';
    const pos = v ? Math.min(b.u1, Math.max(b.u0, at.point.x)) : Math.min(b.v1, Math.max(b.v0, at.point.y));
    const line = v
      ? ([
          { x: pos, y: b.v0 },
          { x: pos, y: b.v1 },
        ] as const)
      : ([
          { x: b.u0, y: pos },
          { x: b.u1, y: pos },
        ] as const);
    const d = Math.round(v ? pos - b.u0 : pos - b.v0);
    const rest = Math.round(v ? b.u1 - pos : b.v1 - pos);
    const where = this.shift ? 'celá podlaha' : 'díl';
    const label = [at.label, `${d} | ${rest} mm (${where})`].filter(Boolean).join(' · ');
    return { lines: [line], snap: { point: at.point, label }, guides: at.guides, selected };
  }
}
