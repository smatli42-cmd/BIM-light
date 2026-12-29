// Kontrola výstupů 2026-12-29, část 3: DXF se známou geometrií (vlastní zápis, vložené a vnořené bloky se zrcadlením,
// natočením a měřítkem, OCS s normálou −Z) → import. Body načtené kresby se porovnají s vlastním výpočtem.
import { describe, expect, it } from 'vitest';
import type { DraftShape } from '../drafting/types.ts';
import { dxfBlock, dxfEntity, dxfFile, dxfInsert, dxfLayer, dxfText } from '../samples/dxf-ukazka.ts';
import { fixture } from '../testing/fixture.ts';
import { decodeDxf, readDxf } from './index.ts';
import { WHOLE_DRAWING } from './types.ts';

type P = readonly [number, number];
type Map2 = (p: P) => P;
type Row = readonly [number, number | string];

/** Náhodná čísla se semínkem (mulberry32). */
function random(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Bod v podílu `t` úseku a → b s vyboulením (vlastní výpočet: střed z výšky oblouku). */
function onBulge([ax, ay]: P, [bx, by]: P, bulge: number, t: number): P {
  if (Math.abs(bulge) < 1e-12) return [ax + (bx - ax) * t, ay + (by - ay) * t];
  const sweep = 4 * Math.atan(bulge);
  const k = 1 / (2 * Math.tan(sweep / 2));
  const [cx, cy] = [(ax + bx) / 2 - (by - ay) * k, (ay + by) / 2 + (bx - ax) * k];
  const [c, s] = [Math.cos(sweep * t), Math.sin(sweep * t)];
  return [cx + (ax - cx) * c - (ay - cy) * s, cy + (ax - cx) * s + (ay - cy) * c];
}
const onArc = (cx: number, cy: number, r: number, deg: number): P => [
  cx + r * Math.cos((deg * Math.PI) / 180),
  cy + r * Math.sin((deg * Math.PI) / 180),
];

const N = 16;
const steps = Array.from({ length: N + 1 }, (_, i) => i / N);

/** Body načteného tvaru po celé délce. */
function pointsOf(s: DraftShape): P[] {
  if (s.kind === 'line') return steps.map((t) => onBulge([s.a.x, s.a.y], [s.b.x, s.b.y], 0, t));
  const DEG = 180 / Math.PI;
  if (s.kind === 'circle') return steps.map((t) => onArc(s.center.x, s.center.y, s.radius, 360 * t));
  if (s.kind === 'arc') {
    const turn = (((s.end - s.start) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) || 2 * Math.PI;
    return steps.map((t) => onArc(s.center.x, s.center.y, s.radius, (s.start + turn * t) * DEG));
  }
  if (s.kind !== 'polyline') return [];
  const { points, bulges, closed } = s.path;
  return points.flatMap((a, i): P[] => {
    const b = points[(i + 1) % points.length]!;
    if (i === points.length - 1 && !closed) return [];
    return steps.map((t) => onBulge([a.x, a.y], [b.x, b.y], bulges[i] ?? 0, t));
  });
}

/** Největší vzdálenost bodů `a` od lomené čáry přes hustě vzaté body `b`. */
function away(a: readonly P[], b: readonly P[]): number {
  const near = ([x, y]: P) =>
    b.slice(1).reduce((best, q, i) => {
      const p = b[i]!;
      const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
      const l = dx * dx + dy * dy;
      const t = l ? Math.min(1, Math.max(0, ((x - p[0]) * dx + (y - p[1]) * dy) / l)) : 0;
      return Math.min(best, Math.hypot(x - p[0] - dx * t, y - p[1] - dy * t));
    }, Infinity);
  return Math.max(...a.map(near));
}

interface Made {
  readonly text: string;
  /** Body skutečné křivky v souřadnicích bloku, hustě. */
  readonly points: readonly P[];
}

const dense = Array.from({ length: 721 }, (_, i) => i / 720);

function entity(rnd: () => number): Made {
  const v = (k = 1000) => Math.round((rnd() * 2 - 1) * k * 1e4) / 1e4;
  const flip = rnd() < 0.3;
  const ocs: Row[] = flip ? [[210, 0], [220, 0], [230, -1]] : []; // prettier-ignore
  const out = (ps: P[]): P[] => (flip ? ps.map(([x, y]) => [-x, y]) : ps);
  const kind = Math.floor(rnd() * 5);
  const [x, y, r] = [v(), v(), 50 + Math.abs(v(400))];
  if (kind === 0) {
    const [bx, by] = [v(), v()];
    const text = dxfEntity('LINE', '0', [10, x], [20, y], [11, bx], [21, by]);
    return { text, points: dense.map((t) => onBulge([x, y], [bx, by], 0, t)) };
  }
  if (kind === 1)
    return {
      text: dxfEntity('CIRCLE', '0', [10, x], [20, y], [40, r], ...ocs),
      points: out(dense.map((t) => onArc(x, y, r, 360 * t))),
    };
  if (kind === 2) {
    const [from, turn] = [Math.floor(rnd() * 360), 20 + Math.floor(rnd() * 300)];
    return {
      text: dxfEntity('ARC', '0', [10, x], [20, y], [40, r], [50, from], [51, (from + turn) % 360], ...ocs),
      points: out(dense.map((t) => onArc(x, y, r, from + turn * t))),
    };
  }
  if (kind === 3) {
    const [axis, ratio, turn] = [[v(500), v(500)] as P, 0.2 + rnd() * 0.8, 1 + rnd() * 5];
    const at = (t: number): P => [
      x + axis[0] * Math.cos(t) - axis[1] * ratio * Math.sin(t),
      y + axis[1] * Math.cos(t) + axis[0] * ratio * Math.sin(t),
    ];
    const text = dxfEntity('ELLIPSE', '0', [10, x], [20, y], [11, axis[0]], [21, axis[1]], [40, ratio], [41, 0], [42, turn]); // prettier-ignore
    return { text, points: dense.map((t) => at(t * turn)) };
  }
  const list = Array.from({ length: 4 }, () => [v(), v(), rnd() < 0.5 ? v(1) : 0] as const);
  const rows = list.flatMap(([px, py, b]): Row[] => [[10, px], [20, py], ...(b ? [[42, b] as const] : [])]);
  const segs = list.map((a, i) => [a, list[(i + 1) % list.length]!] as const);
  return {
    text: dxfEntity('LWPOLYLINE', '0', [90, 4], [70, 1], ...rows, ...ocs),
    points: out(
      segs.flatMap(([a, b]) =>
        dense.filter((_, i) => i % 4 === 0).map((t) => onBulge([a[0], a[1]], [b[0], b[1]], a[2], t)),
      ),
    ),
  };
}

/** Vložení bloku: řádky INSERT a vlastní výpočet, kam padne bod bloku. */
function insert(rnd: () => number, name: string, base: P): { text: string; map: Map2; even: boolean } {
  const pick = <T>(list: readonly T[]) => list[Math.floor(rnd() * list.length)]!;
  const [x, y, deg] = [Math.round(rnd() * 5000), Math.round(rnd() * 5000), pick([0, 30, 90, 137, 270])];
  const [sx, sy] = pick([[1, 1], [-1, 1], [2, 2], [1, -1], [0.5, 1.5], [-2, 1]] as const); // prettier-ignore
  const flip = rnd() < 0.25;
  const [c, s] = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
  const map: Map2 = ([px, py]) => {
    const [u, v] = [(px - base[0]) * sx, (py - base[1]) * sy];
    const at = [x + u * c - v * s, y + u * s + v * c] as const;
    return flip ? [-at[0], at[1]] : at;
  };
  const ocs: Row[] = flip ? [[210, 0], [220, 0], [230, -1]] : []; // prettier-ignore
  return {
    text: dxfInsert(name, x, y, [41, sx], [42, sy], [50, deg], ...ocs),
    map,
    even: Math.abs(sx) === Math.abs(sy),
  };
}

const S = 'navrh-editor-2d / ED8 1';

describe(`${S}: DXF se známou geometrií → import`, () => {
  it.each([1, 2, 3, 4, 5, 6])(`${S}: vnořené bloky drží každý bod (semínko %i)`, (seed) => {
    const rnd = random(seed);
    for (let n = 0; n < 25; n++) {
      const e = entity(rnd);
      const inner = insert(rnd, 'VNITRNI', [100, -50]);
      const outer = insert(rnd, 'VNEJSI', [0, 200]);
      const blocks = dxfBlock('VNITRNI', e.text, 100, -50) + dxfBlock('VNEJSI', inner.text, 0, 200);
      const src = readDxf(dxfFile({ blocks, entities: outer.text })).sources.find(
        (x) => x.block === WHOLE_DRAWING,
      )!;
      expect(src.items, `${seed}/${n}`).toHaveLength(1);
      const got = pointsOf(src.items[0]!.shape);
      const want = e.points.map((p) => outer.map(inner.map(p)));
      // Stejné měřítko os zachová oblouky přesně (0,2 mm dá hustota bodů); jiné z nich udělá elipsu z oblouků.
      const size = Math.max(...want.map((p) => Math.hypot(p[0] - want[0]![0], p[1] - want[0]![1])));
      const exact = inner.even && outer.even && !e.text.includes('ELLIPSE');
      const what = `${seed}/${n} ${e.text.split('\n')[1]} měřítka ${inner.even}/${outer.even}`;
      expect(away(got, want), `${what} mimo`).toBeLessThan(exact ? 0.2 : 0.2 + size * 0.001);
      // Zpátky (nic nechybí): mezi 17 body oblouku je tětiva, proto volnější mez.
      expect(away(want, got), `${what} chybí`).toBeLessThan(0.2 + size * 0.02);
    }
  });

  it(`${S}: jednotky, hladina a čeština dojdou až do značky; kód 1250 i UTF-8`, () => {
    const layers = dxfLayer('Příčky žluté', 1, 50);
    const entities =
      dxfEntity('LINE', 'Příčky žluté', [10, 0], [20, 0], [11, 1.25], [21, 0]) +
      dxfEntity('ARC', 'Příčky žluté', [10, 0], [20, 0], [40, 0.75], [50, 0], [51, 90]) +
      dxfEntity('TEXT', '0', [10, 0.5], [20, 0.25], [40, 0.125], [1, dxfText('Šířka řeky Ď %%c100')]);
    const f = fixture();
    f.run('dxf.import', { content: dxfFile({ units: 6, layers, entities }), kind: 'model', base: 'origin' });
    const drafts = Object.values(f.model.drafts);
    expect(drafts.map((d) => d.shape)).toEqual(
      expect.arrayContaining([
        { kind: 'line', a: { x: 0, y: 0 }, b: { x: 1250, y: 0 } },
        expect.objectContaining({ kind: 'arc', center: { x: 0, y: 0 }, radius: 750 }),
        expect.objectContaining({ kind: 'text', text: 'Šířka řeky Ď Ø100', at: { x: 500, y: 312.5 } }),
      ]),
    );
    const line = 'Žluťoučký kůň ĚŠČŘŽÝÁÍÉ úpěl';
    // Bajty CP1250 zapsané ručně (část znaků) a UTF-8.
    const cp = Uint8Array.from([0x8e, 0x6c, 0x75, 0x9d, 0x20, 0xf9, 0xec, 0xf8, 0xe8, 0xcf]);
    expect(decodeDxf(cp)).toBe('Žluť ůěřčĎ');
    const utf = [...encodeURIComponent(line).matchAll(/%(..)|(.)/g)].map(([, h, c]) =>
      h ? parseInt(h, 16) : c!.charCodeAt(0),
    );
    expect(decodeDxf(Uint8Array.from(utf))).toBe(line);
  });
});
