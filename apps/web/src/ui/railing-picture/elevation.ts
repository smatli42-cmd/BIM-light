// Pohled na dvě pole zábradlí (docs/maketa-editor-typu-ostatni.md 2.5): díly počítá jádro (railingParts – stejné
// jako ve výkresu a 3D), kóty ukazují rozteč, skutečnou mezeru výplně, spodní mezeru a přesahy madla.
import { railingParts, type RailBar, type RailingParts, type RailingType } from '@bim-light/core';
import { dim, f1, mm, path, poly } from '../field-picture/drawing.ts';
import type { P2 } from '../field-picture/solids.ts';
import { wave } from '../layer-picture/notes.ts';
import type { StageSize } from '../type-editor/shell/types.ts';
import { picture } from '../window-picture/base.ts';
import { glare, group, halo, quad, upright } from './shapes.ts';

/** Výška madla ve vzoru (na podestě); typ výšku nezná, patří kusu. */
export const HEIGHT = 1000;

/** Dvě pole nejvyšší rozteče s přesahy madla. */
export const twoFields = (t: RailingType, y = 0): RailingParts =>
  railingParts(
    [
      { x: 0, y, z: 0 },
      { x: 2 * t.posts.spacing, y, z: 0 },
    ],
    HEIGHT,
    t,
    [t.extensionStart, t.extensionEnd],
  );

interface Frame {
  readonly s: number;
  readonly at: (x: number, z: number) => P2;
  readonly left: number;
  readonly right: number;
}

function frameOf(t: RailingType, { w, h }: StageSize): Frame {
  const length = 2 * t.posts.spacing;
  const [e0, e1] = [t.extensionStart, t.extensionEnd].map((e) => Math.max(420, e + 120)) as [number, number];
  const all = length + e0 + e1;
  const s = Math.min((w - 110) / (all - 160), (h - 150) / 1270);
  const x0 = (w - all * s) / 2 + e0 * s + 12;
  const floor = (h + HEIGHT * s) / 2 - 6;
  return { s, at: (x, z) => [x0 + x * s, floor - z * s], left: -e0, right: length + e1 };
}

function slab({ at, left, right }: Frame): string {
  const edge = (x: number) => {
    const [a, b] = [at(x, 20), at(x, -280)];
    return wave(a, b);
  };
  return (
    quad('en2', at(left, 0), at(right, -60)) +
    quad('env', at(left, -60), at(right, -260)) +
    `<path class="gl" d="${path([at(left, 0), at(right, 0)])}"/>` +
    edge(left) +
    edge(right)
  );
}

/** Prut v pohledu; tenké díly mají nejmenší tloušťku `min` px. */
function barView({ at, s }: Frame, b: RailBar, min: number): string {
  const [a, e] = [at(b.a.x, b.a.z), at(b.b.x, b.b.z)];
  if (upright(b)) {
    const half = Math.max(b.w * s, min) / 2;
    return quad('m2', [a[0] - half, a[1]], [e[0] + half, e[1]]);
  }
  const half = Math.max(b.d * s, min) / 2;
  return quad('m2', [a[0], a[1] - half], [e[0], e[1] + half]);
}

function infill(f: Frame, parts: RailingParts, t: RailingType): string {
  const min = t.infill.kind === 'cables' ? 1.4 : 2.2;
  const bars = parts.bars
    .filter((b) => b.kind === 'bar' || b.kind === 'cable')
    .map((b) => barView(f, b, min));
  const panels = parts.panels.map((p) => {
    const q = p.quad.map((c) => f.at(c.x, c.z));
    const [a, b, c] = q as [P2, P2, P2];
    if (p.kind === 'panel') return poly('m2', q);
    return poly('gls', q) + glare([a[0], c[1]], b[0] - a[0], a[1] - c[1]);
  });
  return [...bars, ...panels].join('');
}

function posts(f: Frame, parts: RailingParts, t: RailingType): string {
  const list = parts.bars.filter((b) => b.kind === 'post');
  const foot = (b: RailBar) => {
    const [x, y] = f.at(b.a.x, 0);
    const half = Math.max(b.w * f.s, 6) * 1.3;
    return quad('m2', [x - half, y - 3], [x + half, y]);
  };
  return list.map((b) => barView(f, b, 6) + (t.posts.mount === 'top' ? foot(b) : '')).join('');
}

/** Skutečná mezera výplně ve druhém poli: mezi pruty vodorovně, mezi lanky svisle. */
function gapDim({ at }: Frame, parts: RailingParts, t: RailingType): string {
  const { spacing } = t.posts;
  if (t.infill.kind === 'bars') {
    const bars = parts.bars.filter((b) => b.kind === 'bar' && b.a.x > spacing);
    const i = Math.min(3, bars.length - 2);
    const [a, b] = [bars[i], bars[i + 1]];
    if (!a || !b) return '';
    const [x0, x1] = [a.a.x + a.w / 2, b.a.x - b.w / 2];
    const mid = at((x0 + x1) / 2, 520);
    return halo(dim(at(x0, 520), at(x1, 520), mm(x1 - x0), { k: 'gap', at: [mid[0], mid[1] - 12] }));
  }
  if (t.infill.kind !== 'cables') return '';
  const zs = parts.bars.filter((b) => b.kind === 'cable' && b.a.x > spacing).map((b) => b.a.z);
  const i = Math.floor(zs.length / 2) - 1;
  const [z0, z1] = [zs[i], zs[i + 1]];
  if (z0 === undefined || z1 === undefined) return '';
  const [x, y] = at(spacing * 1.3, (z0 + z1) / 2);
  return halo(dim(at(spacing * 1.3, z0), at(spacing * 1.3, z1), mm(z1 - z0), { k: 'gap', at: [x + 15, y] }));
}

function dims(f: Frame, parts: RailingParts, t: RailingType): string {
  const { at } = f;
  const { spacing } = t.posts;
  const top = at(0, HEIGHT)[1];
  const over = (k: string, a: number, b: number) => {
    const [xa, xb] = [at(a, 0)[0], at(b, 0)[0]];
    const y = top - 26;
    const ext = [xa, xb].map((x): [P2, P2] => [
      [x, y - 4],
      [x, top - 4],
    ]);
    return b - a > 1 ? dim([xa, y], [xb, y], mm(b - a), { k, side: -9, ext }) : '';
  };
  const low = at(0, -260)[1] + 26;
  const pitch = [0, 1].map((i) => {
    const [xa, xb] = [at(i * spacing, 0)[0], at((i + 1) * spacing, 0)[0]];
    const ext = [xa, xb].map((x): [P2, P2] => [
      [x, low - 22],
      [x, low + 4],
    ]);
    return dim([xa, low], [xb, low], mm(spacing), { k: 'pitch', side: 10, ext });
  });
  const length = 2 * spacing;
  const xh = at(-200, 0)[0];
  const height = dim([xh, at(0, 0)[1]], [xh, top], mm(HEIGHT), {
    ...{ k: 'hgt', side: -10, result: true },
    ...(t.extensionStart < 220 && {
      ext: [
        [
          [xh - 4, top],
          [at(0, 0)[0], top],
        ],
      ] as [P2, P2][],
    }),
  });
  const { bottomGap, kind } = t.infill;
  const [bx, by] = at(spacing * 0.62, bottomGap / 2);
  const bottom = halo(
    dim(at(spacing * 0.62, 0), at(spacing * 0.62, bottomGap), mm(bottomGap), { k: 'bot', at: [bx + 15, by] }),
  );
  return (
    over('ovs', -t.extensionStart, 0) +
    over('ove', length, length + t.extensionEnd) +
    pitch.join('') +
    height +
    gapDim(f, parts, t) +
    (kind === 'none' || bottomGap <= 0 ? '' : bottom)
  );
}

/** Konce madla: čára přes madlo, u ohybu i svislý kus. */
function ends(f: Frame, parts: RailingParts, t: RailingType): string {
  // Ohyb dolů přidá za přesah bod o kus níž; konec bez přesahu ho nemá.
  const bent = (ext: number) => (t.end === 'down' && ext > 0 ? 1 : 0);
  const tips = [parts.rail.at(bent(t.extensionStart)), parts.rail.at(-1 - bent(t.extensionEnd))];
  return tips
    .map((p) => {
      const [x, y] = f.at(p?.x ?? 0, p?.z ?? 0);
      const r = Math.max(t.topRail.depth * f.s, 6);
      return `<path class="he" data-d="endk" d="M${f1(x)} ${f1(y - r)}V${f1(y + r)}"/>`;
    })
    .join('');
}

/** Vodorovné madlo i s přesahy jako jeden kus (v datech je po úsecích trasy). */
function handrail(f: Frame, rail: readonly RailBar[]): string {
  const flat = rail.filter((b) => !upright(b));
  const [first] = flat;
  if (!first) return '';
  const xs = flat.flatMap((b) => [b.a.x, b.b.x]);
  const whole = { a: { ...first.a, x: Math.min(...xs) }, b: { ...first.b, x: Math.max(...xs) } };
  return barView(f, { ...first, ...whole }, 6);
}

export function elevationPicture(t: RailingType, size: StageSize): string {
  const f = frameOf(t, size);
  const parts = twoFields(t);
  const rail = parts.bars.filter((b) => b.kind === 'rail');
  const body =
    slab(f) +
    group('fill gap bot', infill(f, parts, t)) +
    group('post pitch', posts(f, parts, t)) +
    group('rail ovs ove', handrail(f, rail)) +
    group(
      'endk',
      rail
        .filter(upright)
        .map((b) => barView(f, b, 6))
        .join(''),
    ) +
    ends(f, parts, t) +
    dims(f, parts, t);
  return picture(size.w, size.h, body, { label: 'Zábradlí – pohled', cls: 'lp mp' });
}
