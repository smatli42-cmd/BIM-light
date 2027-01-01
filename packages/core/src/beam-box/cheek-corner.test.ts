// Roh, kde se kaslík v šikmině potká s koncem boční zdi vikýře (nálezy z praxe 31. 12. 2026 a 1. 1. 2027): rovný strop dojde
// ke kaslíku po celé tloušťce zdi, šikmina tam skončí a zeď stojí nad nimi. Scéna je vymyšlená.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { insidePolygons } from '../covering/clip-line.ts';
import { wallQuantities } from '../schedule/quantities.ts';
import { exactCutRows } from '../section/content.ts';
import { wallCut } from '../section/cut.ts';
import { sectionFrame } from '../section/frame.ts';
import { drawSection } from '../section/index.ts';
import type { SlabOpening } from '../slab-opening/types.ts';
import { wallSolids } from '../solids-3d/index.ts';
import { fixture } from '../testing/fixture.ts';
import { solidVolume } from '../testing/reveal-fixture.ts';
import { CEILING_TYPE_ID } from '../slab-roof/library.ts';
import type { Wall } from '../wall/types.ts';
import { solvedBoxes } from './solve.ts';

/** Vikýř x 5 500–8 500, jeho boční zeď je tlustá 258 a končí v y = 1 300, kousek za kaslíkem (hrana y ≈ 1 249). */
const [X0, X1, THICK, END] = [5500, 8500, 258, 1300] as const;
/** Líc rovného stropu; se šikminou by se sám potkal v y ≈ 1 500. */
const CEILING = 3000;

/**
 * `hole` = o kolik je otvor ve střeše z každé strany užší než vikýř (0 = po vnější líc boční zdi), `end` = konec zdi,
 * `boxed` = trám má kaslík.
 */
function corner(hole: number, endY: number = END, boxed = true) {
  const f = fixture();
  const { storeyId } = f;
  f.run('wall.rectangle', { storeyId, typeId: f.type('Zdivo 300'), a: vec(0, 0), b: vec(14000, 12000) });
  const [roofId = ''] = f.run('roof.create', {
    ...{ storeyId, typeId: 'roof-type-tiles-240', shape: 'gable', slope: 22, refOffset: 2409 },
    rect: { a: vec(0, 0), b: vec(14000, 12000) },
  });
  const [dormer = ''] = f.run('dormer.create', {
    ...{ roofId, edge: 0, along: (X0 + X1) / 2, width: X1 - X0, front: 'facade', frontBase: 0 },
    ...{ frontHeight: 3300, eaveDistance: 0, roofTo: 'slope', slope: 3, window: false },
  });
  f.run('dormer.detach', { dormerIds: [dormer] });
  const open = Object.values(f.model.slabOpenings)[0] as SlabOpening;
  const outline = open.outline.map((p) => vec(p.x < (X0 + X1) / 2 ? X0 + hole : X1 - hole, p.y));
  f.run('slabOpening.setOutline', { openingId: open.id, outline });
  const cheeks = Object.values(f.model.elements).filter(
    (w): w is Wall => w.category === 'wall' && !!w.roofBase,
  );
  for (const w of cheeks) {
    const end = w.path.start.y > w.path.end.y ? 'start' : 'end';
    f.run('wall.moveEndpoint', { wallId: w.id, end, point: vec(w.path[end].x, endY) });
  }
  const ceiling = (a: ReturnType<typeof vec>, b: ReturnType<typeof vec>) =>
    f.run('slab.create', {
      ...{ storeyId, typeId: CEILING_TYPE_ID, slabFunction: 'ceiling', rect: { a, b } },
      topOffset: CEILING + 214,
    })[0] ?? '';
  const attic = ceiling(vec(0, 3000), vec(14000, 9000));
  f.run('slab.joinRoof', { slabId: attic, roofId });
  ceiling(vec(X0 + THICK, 300), vec(X1 - THICK, 3000));
  const [typeId] = f.run('beamType.create', { name: 'T', width: 150, height: 200 });
  const at = (x: number) => ({ x, y: 1150, z: 2849 });
  const beam = { storeyId, role: 'beam', typeId, vAlign: 'bottom', start: at(-150), end: at(14150) };
  const beamIds = f.run('beam.create', beam);
  if (boxed) f.run('beamBox.create', { beamIds });
  const spans = solvedBoxes(f.model)[0]?.spans ?? [];
  const edge = 1150 + Math.max(...spans.map((s) => Math.abs(s.right.x)), 0);
  /** Kusy v řezu napříč kaslíkem v místě `x`; vodorovná míra je y půdorysu. */
  const cut = (x: number) => {
    const [id = ''] = f.run('section.create', { start: vec(x, 0), end: vec(x, 6000) });
    return exactCutRows(f.model, f.model.sections[id]!);
  };
  return { f, attic, roofId, edge, cut, cheekIds: cheeks.map((w) => w.id) };
}

/** Obě poloviny tloušťky zdi. */
const PLACES = [X0 + 40, X0 + THICK - 40, X1 - THICK + 40, X1 - 40];

describe('nálezy z praxe 31. 12. / kaslík u konce boční zdi vikýře', () => {
  it.each(PLACES)(
    'otvor po vnější líc zdi: deska rovného stropu dojde pod zdí až ke kaslíku (x = %i)',
    (x) => {
      const { attic, edge, cut } = corner(0);
      const slab = cut(x).find((r) => r.elementId === attic)!;
      const board = slab.pieces.filter((p) => p.bottom < CEILING + 1);
      expect(Math.min(...board.map((p) => p.u0))).toBeCloseTo(edge, 0);
    },
  );

  it.each(PLACES)('otvor po vnitřní líc zdi: šikmina za kaslíkem pod rovný strop nesahá (x = %i)', (x) => {
    const { attic, roofId, edge, cut } = corner(THICK);
    const rows = cut(x);
    const roof = rows.find((r) => r.elementId === roofId)!;
    const low = roof.pieces.filter((p) => p.u1 > edge + 1 && p.bottom < CEILING - 1 && p.u0 > edge - 60);
    expect(low).toEqual([]);
    const board = rows.find((r) => r.elementId === attic)!.pieces.filter((p) => p.bottom < CEILING + 1);
    expect(Math.min(...board.map((p) => p.u0))).toBeCloseTo(edge, 0);
  });

  /** Zeď pokračuje za kaslík až nad hlavní strop. */
  const LONG = 2600;
  const volumes = ({ f, cheekIds }: ReturnType<typeof corner>) =>
    cheekIds.map((id) => [
      wallQuantities(f.model, f.wall(id), 0).volume,
      wallSolids(f.model, f.wall(id)).reduce((a, s) => a + solidVolume(s), 0) / 1e9,
    ]);

  it.each([0, THICK])(
    'zeď mezi kaslíkem a hlavním stropem jde až ke střeše vikýře (otvor užší o %i)',
    (hole) => {
      const [own, plain] = [corner(hole, LONG), corner(hole, LONG, false)];
      for (const x of PLACES) {
        const frame = sectionFrame({ points: [vec(x, 0), vec(x, 6000)], direction: 'left', depth: null });
        const wall = ({ f, cheekIds }: typeof own, y: number, z: number) =>
          cheekIds.some((id) =>
            wallCut(f.model, f.wall(id), frame, null).some((c) => insidePolygons(vec(y, z), c.shapes)),
          );
        for (const y of [own.edge + 20, own.edge + 130, 1480])
          // Těsně nad deskou a fólií podhledu (13,5 mm) i těsně pod střechou vikýře; do podhledu zeď nezasahuje.
          for (const z of [CEILING + 15, 3100, 3330])
            expect([y, z, wall(own, y, z)]).toEqual([y, z, wall(plain, y, z)]);
        expect(wall(own, own.edge + 130, 3330)).toBe(true);
        expect(wall(own, own.edge + 130, CEILING + 5)).toBe(false);
      }
    },
  );

  it.each([0, THICK])(
    'kaslík zdi ve 3D (IFC) i ve výkazu ubere jen svůj průřez (otvor užší o %i)',
    (hole) => {
      const [own, plain] = [volumes(corner(hole, LONG)), volumes(corner(hole, LONG, false))];
      own.forEach(([listed = 0, solid = 0], i) => {
        expect(solid).toBeCloseTo(listed, 3);
        const gone = (plain[i]?.[0] ?? 0) - listed;
        // Kaslík 198 × 175 mm pod podhledem bez průřezu trámu.
        expect(gone).toBeGreaterThan(0);
        expect(gone).toBeLessThan((0.198 * 0.19 * THICK) / 1000);
      });
    },
  );
});

describe('nálezy z praxe 1. 1. 2027 / řez těsně za bokem vikýře', () => {
  /** Silné čáry (obrys řezu) kolem trámu v řezu v místě `x`, bez čar zdí. */
  const strong = (f: ReturnType<typeof fixture>, x: number) => {
    const [id = ''] = f.run('section.create', { start: vec(x, 0), end: vec(x, 6000) });
    const out = new Set<string>();
    for (const p of drawSection(f.model, id).primitives) {
      if (p.kind !== 'line' || p.source?.role !== 'obrys') continue;
      if (f.model.elements[p.source.elementId ?? '']?.category === 'wall') continue;
      p.points.slice(1).forEach((b, i) => {
        const ends = [p.points[i]!, b];
        if (ends.some((q) => q.x < 1000 || q.x > 1500 || q.y > CEILING + 190)) return;
        out.add(
          ends
            .map((q) => `${Math.round(q.x)},${Math.round(q.y)}`)
            .sort()
            .join(' '),
        );
      });
    }
    return [...out].sort();
  };

  it.each([0, THICK])('u konce úseku kaslíku nezbydou čáry desek a fólie navíc (otvor %i)', (hole) => {
    const { f } = corner(hole, 1100);
    const [b] = solvedBoxes(f.model);
    const ends = b!.spans.map((s) => s.s1 + b!.hull.frame.o.x);
    expect(ends.length).toBeGreaterThan(2);
    for (const end of ends) {
      const far = strong(f, end - 60);
      for (const d of [3, 8, 25])
        expect({ end, d, lines: strong(f, end - d) }).toEqual({ end, d, lines: far });
    }
  });
});
