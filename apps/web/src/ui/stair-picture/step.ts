// Detail stupně (docs/maketa-editor-typu-ostatni.md 2.6): dva stupně z téhož řezu, šířka a výška stupně, přesah
// a tloušťky stupnice a podstupnice.
import { stairSample, stairTypeCut, type StairSample } from '@bim-light/core';
import { comma1 } from '../beam-picture/index.ts';
import { mm } from '../field-picture/drawing.ts';
import type { P2 } from '../field-picture/solids.ts';
import { Ink } from '../layer-picture/layer-shape.ts';
import { breakEdge } from '../layer-picture/notes.ts';
import type { StageSize } from '../type-editor/shell/types.ts';
import { picture, uid, type Mapper } from '../window-picture/base.ts';
import { firstPart, type StairPicture } from './keys.ts';
import { cutBody, dimOn } from './shapes.ts';

const RISERS = 8;
/** Detail začíná na hraně tohoto stupně (dál od uložení dole i nahoře). */
const FIRST = 3;

function dims({ g, parts }: StairSample, map: Mapper): string {
  const { tread: B, riser: H } = g.steps;
  const tread = firstPart(parts, 'tread');
  const riser = firstPart(parts, 'riser');
  const [T, nose] = [tread?.p.thickness ?? 0, tread?.p.nosing ?? 0];
  // Stupnice přesahuje líc podstupnice, který stojí v x = 0.
  const front = nose;
  const at = (x: number, y: number, dx = 0, dy = 0): P2 => {
    const p = map(x, y);
    return [p[0] + dx, p[1] + dy];
  };
  let d =
    dimOn(at(-front, H, 0, -30), at(B - front, H, 0, -30), mm(B), {
      k: 'go',
      side: -10,
      ext: [[at(-front, H, 0, -4), at(-front, H, 0, -34)]],
    }) +
    dimOn(at(-front, 0, -34), at(-front, H, -34), comma1(H), {
      k: 'rise',
      side: -11,
      ext: [[at(-front, H, -38), at(-front, H, -4)]],
    });
  if (tread)
    d += dimOn(at(B * 0.62, H - T), at(B * 0.62, H), comma1(T), {
      k: tread.k,
      at: at(B * 0.62, H, 15, -12),
    });
  if (tread && nose > 0)
    d += dimOn(at(-front, H - T, 0, 26), at(-front + nose, H - T, 0, 26), comma1(nose), {
      k: 'nose',
      at: at(-front, H - T, -13, 26),
      ext: [[at(-front, H - T, 0, 3), at(-front, H - T, 0, 30)]],
    });
  if (riser) {
    const t = riser.p.thickness;
    const x = B;
    d += dimOn(at(x, H + 60), at(x + t, H + 60), comma1(t), { k: riser.k, at: at(x + t, H + 60, 16) });
  }
  return d;
}

export function stepPicture(p: StairPicture, { w, h }: StageSize): string {
  const sample = stairSample(p.m, p.t, RISERS, p.floors);
  const { tread: B, riser: H } = sample.g.steps;
  const [x0, y0] = [FIRST * B, FIRST * H];
  const [left, right] = [-0.55 * B, 1.38 * B];
  const ink = new Ink(p.m, uid());
  const cut = ink.of(stairTypeCut(sample, [x0 + left, x0 + right]));
  const ys = [...cut.own, ...cut.behind].flatMap((c) => c.shapes.flatMap((q) => q.outer));
  // Měřítko podle skutečné výšky výřezu – silná deska nebo vysoká schodnice se musí vejít celá.
  const [low, high] = [Math.min(...ys.map((q) => q.y)) - y0, Math.max(...ys.map((q) => q.y)) - y0];
  const s = Math.min((w - 130) / (2.21 * B), (h - 90) / (high - low), w > 800 ? 1.5 : 1.1);
  const middle = (low + high) / 2;
  const map: Mapper = (x, y) => [w / 2 + (x - 0.45 * B) * s, h / 2 + 14 - (y - middle) * s];
  const body = cutBody(ink, { ...cut, env: [] }, sample.parts, (x, y) => map(x - x0, y - y0));
  // Přerušení vlevo a vpravo přes všechno, co u kraje je.
  const edge = (x: number, out: number) => {
    const near = ys.filter((q) => Math.abs(q.x - x0 - x) < 2).map((q) => q.y - y0);
    if (!near.length) return '';
    return breakEdge(map(x, Math.max(...near) + 14), map(x, Math.min(...near) - 14), [out, 0]);
  };
  const all = ink.defs() + body + edge(left, -9) + edge(right, 9) + dims(sample, map);
  return picture(w, h, all, { label: 'Detail stupně', cls: 'lp mp' });
}
