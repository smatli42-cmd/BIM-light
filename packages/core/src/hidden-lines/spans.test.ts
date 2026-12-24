// Rychlý výpočet zakrytých čar (RD-43): na náhodných scénách dá totéž co původní pomalý a počet porovnání neroste
// s tím, co je schované za nejbližší plochou. Hlídá se počet, ne čas – ten na vytíženém počítači kolísá.
import { describe, expect, it } from 'vitest';
import { slowHidden, slowTop } from '../testing/slow-spans.ts';
import { DIRECTION_3D, fitCamera } from '../view-3d/camera.ts';
import { bodyCandidates } from './candidates.ts';
import { projectorOf } from './projector.ts';
import { hiddenSpans, topSpans, type Seg } from './spans.ts';
import type { LineBody } from './types.ts';
import { lineField, type LineField } from './visible-lines.ts';

const T = 'revize 2026-12-24 / RD-43';

type P = readonly [number, number, number];

/** Kvádr otočený kolem svislé osy o `turn` a nakloněný o `lean` mm na výšku. */
function block([x, y, z]: P, [w, d, h]: P, turn = 0, lean = 0): LineBody {
  const at = (i: number): P => {
    const [u, v] = [i & 1 ? w : 0, i & 2 ? d : 0];
    const top = i & 4 ? 1 : 0;
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    return [x + u * c - v * s + top * lean, y + u * s + v * c, z + top * h];
  };
  const quads = [
    [0, 2, 3, 1],
    [4, 5, 7, 6],
    [0, 1, 5, 4],
    [2, 6, 7, 3],
    [0, 4, 6, 2],
    [1, 3, 7, 5],
  ] as const;
  const mesh = quads.flatMap(([a, b, c, e]) => [a, b, c, a, c, e].flatMap((i) => at(i)));
  return { mesh, edges: [], group: 'zdivo' };
}

function fieldOf(bodies: LineBody[], projection: 'axonometric' | 'perspective', unit = 100): LineField {
  const all = { min: { x: 0, y: 0, z: 0 }, max: { x: 6000, y: 6000, z: 3000 } };
  const camera = fitCamera(all, DIRECTION_3D['south-east'].from, projection);
  const projector = projectorOf(camera, projection, 200);
  const scale = projection === 'perspective' ? 1 : unit;
  return lineField({ bodies, projector, unit: scale, planes: [], fillOf: () => null });
}

/** Všechny úsečky těles (hrany a obrysy) promítnuté do kresby. */
function edgesOf(f: LineField): Seg[] {
  const out: Seg[] = [];
  f.scene.bodies.forEach((_, i) => bodyCandidates(f.scene, i, (c) => out.push(c)));
  return out;
}

/** Opakovatelná náhodná čísla 0–1. */
function randomOf(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 48271) % 2147483647;
    return s / 2147483647;
  };
}

/** Kvádry různých velikostí; polovina v modulu 250 mm (lícují a dotýkají se), zbytek volně natočený a šikmý. */
function randomBodies(random: () => number, count: number): LineBody[] {
  return Array.from({ length: count }, (_, i) => {
    const step = i % 2 ? 250 : 1;
    const n = (most: number) => Math.round((random() * most) / step) * step;
    const size: P = [n(3000) + step, n(1500) + step, n(2500) + step];
    const place: P = [n(5000), n(5000), n(2000)];
    return i % 2 ? block(place, size) : block(place, size, random() * 3, n(600));
  });
}

describe(`${T}: rychlý výpočet proti původnímu`, () => {
  for (const projection of ['axonometric', 'perspective'] as const)
    it(`${projection}: stejné zakryté úseky i nejbližší plochy na náhodných scénách`, () => {
      let [covered, partly] = [0, 0];
      for (let seed = 1; seed <= 12; seed++) {
        const random = randomOf(seed * 7919);
        const f = fieldOf(randomBodies(random, 6 + 4 * seed), projection, seed % 3 ? 100 : 20);
        const edges = edgesOf(f);
        const any = () => edges[Math.floor(random() * edges.length)] as Seg;
        // Kromě hran i spojnice náhodných míst: jdou skrz tělesa a mění hloubku.
        const across = Array.from({ length: 100 }, (): Seg => {
          const [p, q] = [any(), any()];
          return { ax: p.ax, ay: p.ay, ad: p.ad, bx: q.bx, by: q.by, bd: q.bd };
        }).filter((e) => Math.hypot(e.bx - e.ax, e.by - e.ay) > 1e-3);
        for (const e of [...edges, ...across]) {
          const { spans } = slowHidden(f, e);
          expect(hiddenSpans(f, e)).toEqual(spans);
          expect(topSpans(f, e)).toEqual(slowTop(f, e));
          if (spans.length === 1 && spans[0]?.[0] === 0 && spans[0][1] === 1) covered++;
          else if (spans.length) partly++;
        }
      }
      // Scény opravdu zkoušejí obojí: čáry zakryté celé i jen zčásti.
      expect(Math.min(covered, partly)).toBeGreaterThan(300);
    });
});

describe(`${T}: počet porovnání`, () => {
  /** Cihlová zeď napříč pohledem od jihovýchodu a za ní `rows` řad sloupků; kolik porovnání připadne na jejich čáru. */
  const work = (rows: number) => {
    const turn = Math.PI / 4;
    const bricks = Array.from({ length: 40 * 40 }, (_, i) => {
      const along = ((i % 40) - 20) * 300 * Math.SQRT1_2;
      return block([8000 + along, -4000 + along, Math.floor(i / 40) * 300], [300, 200, 300], turn);
    });
    const posts = Array.from({ length: rows * 20 }, (_, i) =>
      block([(i % 20) * 200, Math.floor(i / 20) * 100, 0], [60, 60, 2000]),
    );
    const f = fieldOf([...bricks, ...posts], 'axonometric');
    const edges: Seg[] = [];
    posts.forEach((_, i) => bodyCandidates(f.scene, bricks.length + i, (c) => edges.push(c)));
    f.grid.tests = 0;
    for (const e of edges) expect(hiddenSpans(f, e)).toEqual([[0, 1]]);
    const slow = edges.reduce((s, e) => s + slowHidden(f, e).tests, 0);
    return { fast: f.grid.tests / edges.length, slow: slow / edges.length };
  };

  it('čtyřikrát víc těles za zdí nepřidá jedné čáře porovnání', () => {
    const [few, many] = [work(5), work(20)];
    expect(many.fast).toBeLessThan(few.fast * 1.3);
    expect(many.fast).toBeLessThan(many.slow / 3);
  });
});
