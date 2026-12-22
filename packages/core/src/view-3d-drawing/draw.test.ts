// Akceptační list „3D pohled na výkrese“ 4–8: kresba uloženého pohledu z modelu – pera, výplně, viditelnost, paměť.
import { describe, expect, it } from 'vitest';
import { must, room, start } from '../ai/scenario-helpers.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { workCounts } from '../memo/work-counts.ts';
import { sourceDrawing } from '../sheet/source.ts';
import { viewSolids } from './content.ts';
import { drawnAsHiddenLines } from './paper.ts';
import { slabMesh } from './slab-mesh.ts';

type Of<K extends Primitive['kind']> = Extract<Primitive, { kind: K }>;

function setup() {
  const c = start();
  const walls = room(c);
  const [id] = c.ai.call<string[]>('view3d.create', {
    name: 'Axonometrie',
    camera: { direction: 'south-east', projection: 'axonometric' },
  }) as [string];
  c.ai.call('view3d.setRenderMode', { viewId: id, mode: 'hidden-lines' });
  const draw = () => {
    const d = must(sourceDrawing(c.ai.model(), { kind: 'view3d', id }) ?? undefined);
    return {
      lines: d.primitives.filter((p): p is Of<'line'> => p.kind === 'line'),
      fills: d.primitives.filter((p): p is Of<'fill'> => p.kind === 'fill'),
      ids: new Set(d.primitives.map((p) => p.source?.elementId)),
    };
  };
  return { c, walls, id, draw };
}

describe('3D pohled na výkrese 4–6: kresba podle pohledu', () => {
  it('Skryté hrany jsou jen čáry a obrys má silnější pero než vnitřní hrany', () => {
    const { draw } = setup();
    const { lines, fills } = draw();
    expect(fills).toHaveLength(0);
    const pen = (role: string) => must(lines.find((l) => l.source?.role === role)).stroke.pen;
    expect(pen('obrys')).toBeGreaterThan(pen('hrana'));
  });

  it('Materiály přidají jednobarevné plochy; Skica se kreslí jako Skryté hrany a pohled to ví', () => {
    const { c, id, draw } = setup();
    const plain = draw();
    c.ai.call('view3d.setRenderMode', { viewId: id, mode: 'materials' });
    expect(draw().fills.length).toBeGreaterThan(0);
    c.ai.call('view3d.setRenderMode', { viewId: id, mode: 'sketch' });
    expect(draw()).toEqual(plain);
    expect(drawnAsHiddenLines(must(c.ai.model().views3d[id]))).toBe('Skica');
  });

  it('řezná plocha má výplň a pero řezu i v čárovém režimu', () => {
    const { c, id, draw } = setup();
    const plane = { origin: { x: 3000, y: 2000, z: 0 }, normal: { x: 0, y: 1, z: 0 } };
    c.ai.call('view3d.setCutPlane', { viewId: id, plane });
    const { lines, fills } = draw();
    expect(fills.length).toBeGreaterThan(0);
    const cut = must(lines.find((l) => l.source?.role === 'obrys řezu')).stroke.pen;
    const edge = must(lines.find((l) => l.source?.role === 'hrana')).stroke.pen;
    expect(cut).toBeGreaterThan(edge);
  });

  it('skrytý prvek a jiné podlaží v kresbě nejsou (jako ve 3D okně)', () => {
    const { c, walls, id, draw } = setup();
    expect(draw().ids.has(must(walls[3]))).toBe(true);
    c.ai.call('view.hideElements', { viewId: id, elementIds: [walls[3]] });
    expect(draw().ids.has(must(walls[3]))).toBe(false);
    c.ai.call('view3d.setStoreys', { viewId: id, storeyIds: [] });
    expect(draw().ids.size).toBe(0);
  });
});

describe('3D pohled na výkrese 7: totéž, co ukazuje 3D okno', () => {
  it('trám zalícovaný s lícem stěny je na ní vidět (krokev v líci okapu)', () => {
    const { c, walls, id, draw } = setup();
    // Zdivo nejjižnější stěny: líc = nejmenší y jejích těles.
    const ys = viewSolids(c.ai.model(), must(c.ai.model().views3d[id]))
      .filter((s) => s.elementId === walls[3])
      .flatMap((s) => s.slabs.flatMap(slabMesh).filter((_, i) => i % 3 === 1));
    const y = Math.min(...ys);
    const [beam] = c.ai.call<string[]>('beam.create', {
      storeyId: c.storeyId,
      role: 'beam',
      start: { x: 1500, y, z: 1500 },
      end: { x: 1500, y: y + 100, z: 1500 },
    });
    expect(draw().ids.has(must(beam))).toBe(true);
  });
});

describe('doplněk PDF vrstvy: původ čar a ploch', () => {
  it('každá čára i plocha nese prvek modelu a roli; čáry stěny nepřesáhnou stěnu', () => {
    const { c, id, walls, draw } = setup();
    c.ai.call('view3d.setRenderMode', { viewId: id, mode: 'materials' });
    const plane = { origin: { x: 3000, y: 2000, z: 0 }, normal: { x: 0, y: 1, z: 0 } };
    c.ai.call('view3d.setCutPlane', { viewId: id, plane });
    const { lines, fills } = draw();
    const m = c.ai.model();
    for (const p of [...lines, ...fills]) expect(m.elements[p.source.elementId as string]).toBeDefined();
    expect(new Set(fills.map((p) => p.source.role))).toEqual(new Set(['výplň řezu', 'pohledová plocha']));
    // Délka čar jedné stěny je nejvýš obvod jejího kvádru (6 m × 3 m), ne obrys celé místnosti.
    for (const w of walls) {
      const xs = lines.filter((l) => l.source.elementId === w).flatMap((l) => l.points.map((q) => q.x));
      if (xs.length) expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(6000);
    }
  });
});

describe('3D pohled na výkrese 10: počítá se jen po změně modelu nebo pohledu', () => {
  it('totéž zadání i změna kót, listu a jména pohledu vrátí hotovou kresbu; posun stěny ji přepočítá', () => {
    const { c, walls, id } = setup();
    const draw = () => sourceDrawing(c.ai.model(), { kind: 'view3d', id });
    const first = draw();
    const before = workCounts().drawView3d;
    c.ai.call('view3d.rename', { viewId: id, name: 'Jinak' });
    c.ai.call('sheet.place', { source: { kind: 'view3d', id }, at: { x: 100, y: 100 } });
    expect(draw()).toBe(first);
    expect(workCounts().drawView3d).toBe(before);
    c.ai.call('wall.move', { wallIds: [walls[0]], vector: { x: -500, y: 0 } });
    expect(draw()).not.toBe(first);
    expect(workCounts().drawView3d).toBe(before + 1);
  });
});
