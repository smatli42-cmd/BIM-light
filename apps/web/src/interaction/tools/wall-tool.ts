// Nástroj Stěna – metody jedna stěna a řetěz (katalog kreslení, části 1–2; koncepce rozhraní, část 2 D, I):
// tracker u kurzoru, Tab mezi délkou a úhlem, Enter potvrdí, klik na první bod obrys uzavře, Esc /
// dvojklik / pravé tlačítko řetěz ukončí, Backspace vrátí poslední stěnu, mezerník přehodí stranu.
// U řetězu se po prvním kliku volí druh úseku (úsečka / tečný oblouk / oblouk bodem, klávesa M).
// Napojení se ukládá jako vztah (základ 24).
import { newWallParams } from '../../session/new-wall-height.ts';
import { dist, trackerPoint, type Id, type Path, type SnapResult, type Vec2 } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { clearTyped, editTyped } from '../../session/ui-state.ts';
import { deltaFields } from '../tracker-fields.ts';
import type { KeyInfo, Overlay, PointerInfo, Tool, TrackerField } from '../types.ts';
import { arcGhost, arcInfo } from './arc-helpers.ts';
import { newTaperParams } from '../../session/new-wall-taper.ts';
import { LENGTH_ANGLE } from '../../session/typed-check.ts';
import { taperFields, taperGhost } from './taper-helpers.ts';
import { chainBack, chainLinks, snapLabel, syncChain, type Chain } from './wall-chain.ts';
import { offerLonger, shortTyped } from './wall-short.ts';
import { endDirection, nextSegment, segmentPath, type Segment } from './wall-segment.ts';

export class WallTool implements Tool {
  readonly id = 'wall';
  private chain: Chain | null = null;
  private snapRes: SnapResult | null = null;
  private end: Vec2 | null = null;
  private path: Path | null = null;
  private length = 0;
  private angle = 0;
  private last: PointerInfo | null = null;
  /** Druh úseku řetězu a bod oblouku (oblouk bodem). */
  seg: Segment = 'line';
  private through: Vec2 | null = null;

  constructor(private readonly s: Session) {}

  private get single(): boolean {
    return this.s.wallMethod === 'single' || this.s.wallMethod === 'taper';
  }

  hint(): string {
    if (!this.chain)
      return 'Klikni počátek stěny (přichytává se; C střídá kandidáty, Alt vypne). Mezerník = strana.';
    if (this.seg === 'tangent') return 'Klikni konec tečného oblouku. M = druh úseku, Esc končí.';
    if (this.seg === 'arc')
      return this.through ? 'Klikni konec oblouku.' : 'Klikni bod na oblouku, pak konec. M = druh úseku.';
    return 'Klikni konec, nebo napiš délku (Tab = úhel, 90° = doprava) a Enter. Klik na první bod uzavře, Esc končí.';
  }

  /** Plovoucí nabídka druhu úseku (jen řetěz, po prvním kliku). */
  segmentMenu(): { at: Vec2; seg: Segment; tangentOk: boolean; dir: number | null } | null {
    if (!this.chain || this.single) return null;
    const dir = this.chain.prevDir;
    return { at: this.chain.pt, seg: this.seg, tangentOk: dir !== null, dir };
  }

  setSegment(seg: Segment) {
    this.seg = seg === 'tangent' && this.chain?.prevDir === null ? 'line' : seg;
    this.through = null;
    if (this.last) this.move(this.last);
    this.s.changed();
  }

  move(p: PointerInfo) {
    this.last = p;
    const c = this.chain;
    const s = this.s;
    const line = this.seg === 'line';
    this.snapRes = s.snap(p.world, {
      from: line ? (c?.pt ?? null) : null,
      prevDir: c?.prevDir ?? null,
      orthoOnly: p.shift,
      alt: p.alt,
    });
    if (!c) {
      this.end = this.snapRes.point;
      return;
    }
    let end = this.snapRes.point;
    if (line) {
      const tr = trackerPoint(c.pt, end, c.prevDir, { length: s.typed.len, angle: s.typed.ang });
      end = tr.point;
      if (!tr.typed && c.count >= 2 && dist(end, c.first) < s.viewport.px(10)) end = c.first;
      if (tr.typed) this.snapRes = { ...this.snapRes, snap: null, guides: [] };
      this.length = tr.length;
      this.angle = tr.angleDeg;
    }
    this.end = end;
    this.path = segmentPath(this.seg, c.pt, end, c.prevDir, this.through);
  }

  down(p: PointerInfo) {
    if (p.button === 2) return this.endChain();
    if (p.button !== 0) return;
    this.move(p);
    if (!this.end) return;
    if (!this.chain) {
      this.chain = {
        pt: this.end,
        first: this.end,
        prevDir: null,
        count: 0,
        lastWallId: null,
        firstWallId: null,
        stack: [],
      };
      this.seg = 'line';
      clearTyped(this.s.typed);
      return;
    }
    if (this.seg === 'arc' && !this.through) {
      this.through = this.end;
      return;
    }
    if (this.path) this.addPath(this.path);
  }

  up() {}

  dblclick() {
    this.endChain();
  }

  private addPath(path: Path) {
    const c = this.chain;
    const s = this.s;
    if (!c || dist(path.start, path.end) < 1) return;
    syncChain(s, c);
    const closing = c.count >= 2 && dist(path.end, c.first) < 1 && c.firstWallId !== null;
    const typed = this.seg === 'line' ? shortTyped(s) : null;
    const params = {
      storeyId: s.storeyId,
      typeId: s.wallTypeId,
      side: s.wallSide,
      referenceLine: s.wallRefLine,
      status: s.options.newStatus,
      ...newWallParams(s),
      ...(this.seg === 'line' ? newTaperParams(s) : {}),
      autoCross: true,
    };
    if (!this.build(c, path, params, closing)) return;
    // Další Enter bez pohybu myši nesmí tutéž stěnu poslat podruhé.
    this.path = null;
    this.through = null;
    clearTyped(s.typed);
    const [step, wallId] = [c.stack.at(-1), c.lastWallId];
    if (typed !== null && step && wallId)
      offerLonger(s, {
        ...{ chain: c, step, wallId, path, typed, storeyId: params.storeyId },
        redraw: (to) => {
          const ok = this.build(c, to, params, false);
          if (this.last) this.move(this.last);
          return ok;
        },
      });
    if (closing) s.toast('Obrys uzavřen.');
    if (closing || this.single) this.endChain();
  }

  /** Stěna řetězu jedním příkazem a posun řetězu na její konec; false = příkaz neprošel. */
  private build(c: Chain, path: Path, params: object, closing: boolean): boolean {
    const s = this.s;
    const before = s.editor.mark();
    const r = s.run('wall.create', { ...params, path, connections: chainLinks(s, c, path, closing) });
    if (!r.ok) return false;
    const after = s.editor.mark();
    c.stack.push({ pt: c.pt, prevDir: c.prevDir, lastWallId: c.lastWallId, before, after });
    c.prevDir = endDirection(path);
    c.pt = path.end;
    c.count++;
    c.lastWallId = r.created[0] as Id;
    c.firstWallId ??= c.lastWallId;
    return true;
  }

  private endChain() {
    this.chain = null;
    this.path = null;
    this.through = null;
    this.seg = 'line';
    clearTyped(this.s.typed);
  }

  /** Backspace bez napsaného čísla (a Ctrl+Z) vrátí poslední stěnu řetězu (katalog kreslení 1.5). */
  private back() {
    if (!this.chain || !chainBack(this.s, this.chain)) return;
    this.through = null;
    clearTyped(this.s.typed);
  }

  drawing = () => !!this.chain;

  /** Zpět v řetězu: bod oblouku, pak poslední stěna (revize 50-2), nakonec první bod (návrhy 12-30 B4). */
  history(dir: 'undo' | 'redo'): boolean {
    if (dir !== 'undo' || !this.chain) return false;
    if (this.through) this.through = null;
    else if (this.chain.stack.length) this.back();
    else this.endChain();
    return true;
  }

  typedFields = () => (this.chain && this.seg === 'line' ? LENGTH_ANGLE : null);

  key(k: KeyInfo): boolean {
    const s = this.s;
    if (k.key === ' ') {
      s.wallSide = s.wallSide === 'left' ? 'right' : 'left';
      return true;
    }
    if (!this.chain) return false;
    if (k.key.toLowerCase() === 'm' && !k.ctrl && !this.single) {
      this.setSegment(nextSegment(this.seg, this.chain.prevDir !== null));
      return true;
    }
    if (k.key === 'Enter') {
      if (this.path && !(this.seg === 'arc' && !this.through)) this.addPath(this.path);
      return true;
    }
    if (k.key === 'Backspace' && s.typed[s.typed.field] === '') {
      this.back();
      return true;
    }
    if (this.seg === 'line' && editTyped(s.typed, k.key, true)) {
      if (this.last) this.move(this.last);
      return true;
    }
    return false;
  }

  escape(): boolean {
    if (this.through) {
      this.through = null;
      return true;
    }
    if (!this.chain) return false;
    this.endChain();
    return true;
  }

  overlay(): Overlay {
    const r = this.snapRes;
    const snap = r?.snap && this.end ? { point: this.end, label: snapLabel(r) } : null;
    if (!this.chain || !this.path) return { snap, guides: r?.guides ?? [] };
    const markers = this.through ? [this.through] : [];
    const ghost = this.s.wallMethod === 'taper' ? taperGhost(this.s, this.path) : arcGhost(this.s, this.path);
    return { snap, guides: r?.guides ?? [], ghosts: [ghost], markers };
  }

  tracker(): TrackerField[] | null {
    if (!this.chain || !this.end || !this.path) return null;
    const t = this.s.typed;
    if (this.seg !== 'line') {
      const info = arcInfo(this.path);
      return [
        { label: 'Poloměr', value: info.radius, active: false },
        { label: 'Středový úhel', value: info.sweep, active: false },
      ];
    }
    const ang = Math.round(this.angle * 10) / 10;
    return [
      {
        label: 'Délka',
        value: t.len !== '' ? `${t.len}▏` : String(Math.round(this.length)),
        active: t.field === 'len',
      },
      {
        label: 'Úhel',
        value: t.ang !== '' ? `${t.ang}▏` : `${String(ang).replace('.', ',')}°`,
        active: t.field === 'ang',
      },
      ...deltaFields(this.path.start, this.path.end),
      ...taperFields(this.s),
    ];
  }
}
