// Stěna z obrysu (STAV-steny-tvar, vzor Archicad mnohoúhelníková stěna a kouzelná hůlka): metoda Obrys kreslí
// uzavřený obrys jako řetězová čára 2D kresby (úsečky, oblouky – klávesa M, délka a úhel číslem; klik na první
// bod nebo Enter uzavře) a vytvoří wall.fromOutline; metoda Kouzelná hůlka klikem do oblasti ohraničené
// 2D čarami a stěnami vytvoří wall.fromRegion. Výška z panelu nástroje Stěna.
import type { DraftPath, DraftShape, Vec2 } from '@bim-light/core';
import { newWallParams } from '../../session/new-wall-height.ts';
import type { Session } from '../../session/session.ts';
import type { KeyInfo, Overlay, PointerInfo, Tool, TrackerField } from '../types.ts';
import { DraftEngine, type DraftHost } from './draft/draft-engine.ts';
import { snapLabel } from './wall-chain.ts';
import type { Segment } from './wall-segment.ts';

/** Výška a stav nové stěny (jako u nástroje Stěna; připojení vršku k desce / střeše tu není). */
function base(s: Session) {
  return {
    storeyId: s.storeyId,
    typeId: s.wallTypeId,
    height: newWallParams(s).height,
    status: s.options.newStatus,
  };
}

/** Obrys z tvaru řetězu: otevřený se uzavře rovným úsekem. */
function closed(shape: DraftShape): DraftPath | null {
  if (shape.kind !== 'polyline') return null;
  const p = shape.path;
  const bulges = p.closed ? p.bulges : [...p.bulges, 0];
  const arcs = bulges.some((b) => Math.abs(b) > 1e-9);
  return p.points.length >= (arcs ? 2 : 3) ? { points: p.points, bulges, closed: true } : null;
}

export class OutlineWallTool implements Tool {
  readonly id = 'wallOutline';
  readonly engine: DraftEngine;
  private guides: readonly (readonly [Vec2, Vec2])[] = [];
  private label: string | null = null;

  constructor(private readonly s: Session) {
    const host: DraftHost = {
      s,
      owner: () => ({ storeyId: s.storeyId }),
      px: (n) => s.viewport.px(n),
      snap: (raw, from, prevDir, shift, alt, guidePoints) => {
        const r = s.snap(raw, { from, prevDir, orthoOnly: shift, alt, guidePoints, angleStep: 15 });
        this.guides = r.guides;
        this.label = r.snap ? snapLabel(r) : null;
        return { point: r.point, label: this.label, guides: r.guides };
      },
      commit: (shape) => {
        const path = closed(shape);
        if (!path) {
          s.toast('Obrys potřebuje aspoň 3 body.', 'bad');
          return false;
        }
        const r = s.run('wall.fromOutline', {
          ...base(s),
          outline: { points: path.points, bulges: path.bulges },
        });
        if (r.ok) s.toast('Stěna z obrysu vytvořena.');
        return r.ok;
      },
    };
    this.engine = new DraftEngine(host, 'polyline');
  }

  hint = () =>
    this.engine.points.length
      ? 'Klikni další bod obrysu (M = oblouk, číslo = délka). Klik na první bod nebo Enter obrys uzavře, Esc zruší.'
      : 'Klikni první bod obrysu stěny (přichytává se; Alt vypne).';
  move = (p: PointerInfo) => this.engine.move(p.world, p.shift, p.alt);
  down = (p: PointerInfo) => this.engine.down(p.world, p.button, p.shift, p.alt);
  up() {}
  dblclick = () => this.engine.finish();
  key = (k: KeyInfo) => this.engine.key(k);
  escape = () => this.engine.escape();
  drawing = () => this.engine.drawing();
  tracker = (): TrackerField[] | null => this.engine.tracker();
  segmentMenu = () => this.engine.menu();
  setSegment = (seg: Segment) => this.engine.setSegment(seg);

  overlay(): Overlay {
    const e = this.engine;
    const snap = this.label && e.cur ? { point: e.cur, label: this.label } : null;
    const shape = e.previewShape();
    const path = shape ? closed(shape) : null;
    const markers = [...e.points, ...(e.through ? [e.through] : [])];
    const params = path ? { ...base(this.s), outline: { points: path.points, bulges: path.bulges } } : null;
    const previewModel = params ? this.s.editor.preview('wall.fromOutline', params) : null;
    return { snap, guides: this.guides, markers, previewModel };
  }
}

export class WandWallTool implements Tool {
  readonly id = 'wallWand';
  constructor(private readonly s: Session) {}

  hint = () =>
    'Kouzelná hůlka: klikni do oblasti ohraničené 2D čarami nebo stěnami – vznikne v ní stěna z obrysu.';
  move() {}
  up() {}
  key = () => false;
  escape = () => false;
  tracker = (): TrackerField[] | null => null;

  down(p: PointerInfo) {
    if (p.button !== 0) return;
    const r = this.s.run('wall.fromRegion', { ...base(this.s), point: p.world });
    if (r.ok) this.s.toast('Stěna z obrysu vytvořena.');
  }

  overlay(): Overlay {
    return {};
  }
}
