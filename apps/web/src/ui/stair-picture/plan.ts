// Kresba schodiště v půdorysu (docs/maketa-editor-typu-ostatni.md 2.6): stupně pod řezem plně, nad ním čárkovaně,
// čára řezu a výstupní čára z týchž funkcí jako výkres.
import {
  STAIR_SAMPLE_WIDTH,
  stairSample,
  stairTypePlan,
  type StairPlanStroke,
  type StairSample,
  type StairTypePlan,
  type Vec2,
} from '@bim-light/core';
import { arc, f1, keyed, mm, path } from '../field-picture/drawing.ts';
import type { P2 } from '../field-picture/solids.ts';
import { note } from '../layer-picture/notes.ts';
import type { StageSize } from '../type-editor/shell/types.ts';
import { picture, type Mapper } from '../window-picture/base.ts';
import type { StairPicture } from './keys.ts';
import { spiralRadius, spiralSample } from './spiral.ts';

const RISERS = 16;
/** Rovina řezu půdorysu, když ji typ nemá vlastní (běžný pohled). */
export const VIEW_CUT = 1200;

const strokes = (list: readonly (readonly Vec2[])[], map: Mapper): string =>
  list.map((l) => path(l.map((q) => map(q.x, q.y)))).join('');

const drawn = (cls: string, k: string, list: readonly (readonly Vec2[])[], map: Mapper): string =>
  list.length ? `<path class="${cls}"${keyed(k)} d="${strokes(list, map)}"/>` : '';

function lines(p: StairTypePlan, map: Mapper): string {
  const of = (part: StairPlanStroke['part'], hidden: boolean) =>
    [...p.steps, ...p.structure].filter((l) => l.part === part && !!l.hidden === hidden).map((l) => l.points);
  return (
    drawn('dsh', 'pbelow', of('below', true), map) +
    drawn('dsh', 'pabove', [...of('above', true), ...of('above', false)], map) +
    drawn('la', 'pbelow', of('below', false), map) +
    drawn('wkl', 'walk', p.walk, map) +
    drawn('brkl', 'pcut pang', p.breaks, map)
  );
}

/** Úhel čáry řezu: odklon od kolmice k rameni. */
function angle(p: StairTypePlan, map: Mapper, deg: number): string {
  if (!p.at || !p.breaks.length) return '';
  const { point, dir } = p.at;
  const c = map(point.x, point.y);
  const a = (Math.atan2(dir.y, dir.x) * 180) / Math.PI;
  const up: P2 = [c[0], c[1] - 58];
  return (
    `<path class="ax opt" data-d="pang" d="${path([c, up])}"/>` +
    arc(c, 44, [Math.min(a, 90), Math.max(a, 90)], `${f1(deg).replace('.', ',')}°`, {
      ...{ k: 'pang', opt: true },
    })
  );
}

interface Area {
  readonly map: Mapper;
  readonly wall: string;
  readonly labels: (cut: StairTypePlan['at']) => string;
}

function straightArea(sample: StairSample, { w, h }: StageSize): Area {
  const L = (RISERS - 1) * sample.g.steps.tread;
  const W = STAIR_SAMPLE_WIDTH;
  const s = Math.min((w - 90) / (L + 300), (h - 130) / (W + 500));
  const map: Mapper = (x, y) => [(w - L * s) / 2 + x * s, h / 2 - 4 - y * s];
  const [a, b] = [map(-160, W / 2 + 150), map(L + 160, W / 2)];
  const low = map(0, -W / 2)[1] + 18;
  return {
    map,
    wall: `<path class="en" d="${path([a, [b[0], a[1]], b, [a[0], b[1]]])}Z"/>`,
    labels: (cut) => {
      if (!cut) return '';
      const x = map(cut.point.x, 0)[0];
      return (
        note([(x + map(0, 0)[0]) / 2 - 12, low], 'pod řezem') +
        note([(x + map(L, 0)[0]) / 2 + 6, low], 'nad řezem')
      );
    },
  };
}

function spiralArea(sample: StairSample, { w, h }: StageSize): Area {
  const c = sample.g.layout.runs[0]?.arc?.center ?? { x: 0, y: 0 };
  const s = Math.min(w - 90, h - 110) / (2 * spiralRadius(sample) + 200);
  return {
    map: (x, y) => [w / 2 + (x - c.x) * s, h / 2 + 6 - (y - c.y) * s],
    wall: '',
    labels: () => '',
  };
}

/** Výška roviny řezu u konce čáry řezu. */
function cutLabel(p: StairTypePlan, map: Mapper, cut: number, own: boolean, wall: number): string {
  const top = p.breaks.flat().reduce<Vec2 | null>((a, q) => (!a || q.y > a.y ? q : a), null) ?? p.at?.point;
  if (!top) return '';
  const [x, y] = map(top.x, top.y);
  return (
    `<g data-d="pcutz" class="d${own ? '' : ' res'}"><text x="${f1(x + 8)}" y="${f1(y - 14 - wall)}" text-anchor="middle" ` +
    `dominant-baseline="central">řez ve výšce ${mm(cut)} mm</text></g>`
  );
}

export function planPicture(p: StairPicture, z: StageSize): string {
  const spiral = spiralSample(p);
  const sample = spiral ?? stairSample(p.m, p.t, RISERS, p.floors);
  const { map, wall, labels } = spiral ? spiralArea(spiral, z) : straightArea(sample, z);
  const plan = stairTypePlan(sample, VIEW_CUT);
  const own = p.t.plan.cutAbove;
  const body =
    wall +
    lines(plan, map) +
    labels(plan.at) +
    cutLabel(plan, map, own ?? VIEW_CUT, own !== null, spiral ? 0 : map(0, 0)[1] - map(0, 150)[1]) +
    (spiral ? '' : angle(plan, map, p.t.plan.cutAngle));
  return picture(z.w, z.h, body, { label: 'Kresba schodiště v půdorysu', cls: 'lp mp' });
}
