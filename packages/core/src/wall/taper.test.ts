import { describe, expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { layersArea, outlineArea, ownerAt, totalArea, wallAt } from '../testing/junction.ts';
import { allWallGeometry, wallGeometry } from './geometry.ts';
import { wallThicknesses } from './taper.ts';

const minY = (pts: readonly Vec2[]) => Math.min(...pts.map((p) => p.y));
const maxY = (pts: readonly Vec2[]) => Math.max(...pts.map((p) => p.y));

/** Stěna A (0,0) → (5000,0), tloušťka nahoru (+y), lichoběžník 450 → 300 (Zdivo 300). */
function tapered(type = 'Zdivo 300') {
  const f = fixture();
  const a = f.line(vec(0, 0), vec(5000, 0), { typeId: f.type(type), thicknessStart: 450, thicknessEnd: 300 });
  return { f, a };
}

describe('STAV-steny-tvar / lichoběžník 1: data a půdorys', () => {
  it('lichoběžník 450 → 300: líc na straně tloušťky je šikmý, referenční čára rovná, plocha lichoběžníku', () => {
    const { f, a } = tapered();
    const g = wallGeometry(f.model, f.wall(a));
    expect(wallThicknesses(f.model, f.wall(a))).toEqual({ start: 450, end: 300 });
    expect(layersArea(g)).toBeCloseTo(5000 * 375, 3);
    expect(g.faces.opp.start.y).toBeCloseTo(450, 6);
    expect(g.faces.opp.end.y).toBeCloseTo(300, 6);
    expect(g.faces.ref.start.y).toBeCloseTo(0, 6);
    expect(ownerAt(f, vec(100, 440))).toBe('Zdivo keramické');
    expect(ownerAt(f, vec(4900, 320))).toBe('');
  });

  it('mění se jen proměnná (nosná) vrstva, omítky drží tloušťku (a obalí čela do poloviny těla)', () => {
    const f = fixture();
    const a = f.line(vec(0, 0), vec(5000, 0), {
      typeId: f.type('Nosná zeď 330'),
      thicknessStart: 480,
      thicknessEnd: 330,
    });
    const g = wallGeometry(f.model, f.wall(a));
    const plaster = g.layers.filter((l) => l.span.layer.function === 'finish');
    // Čelo: tělo 450 na začátku, 300 na konci → omítka obalí 225 a 150 mm.
    for (const l of plaster) expect(layersArea({ ...g, layers: [l] })).toBeCloseTo(5000 * 15 + 15 * 375, 2);
    expect(layersArea(g)).toBeCloseTo(5000 * 405, 2);
  });

  it('referenční čára v ose: oba líce šikmé, souměrně', () => {
    const f = fixture();
    const a = f.line(vec(0, 0), vec(5000, 0), {
      referenceLine: 'axis',
      thicknessStart: 400,
      thicknessEnd: 200,
    });
    const g = wallGeometry(f.model, f.wall(a));
    expect(g.faces.ref.start.y).toBeCloseTo(-200, 6);
    expect(g.faces.ref.end.y).toBeCloseTo(-100, 6);
    expect(g.faces.opp.end.y).toBeCloseTo(100, 6);
  });

  it('tloušťka menší než stálé vrstvy se odmítne; zakřivit lichoběžníkovou stěnu nejde', () => {
    const f = fixture();
    const a = f.line(vec(0, 0), vec(5000, 0), { typeId: f.type('Nosná zeď 330') });
    const r = f.editor.execute('wall.setTaper', { wallId: a, thicknessStart: 400, thicknessEnd: 20 });
    expect(r.ok).toBe(false);
    f.run('wall.setTaper', { wallId: a, thicknessStart: 400, thicknessEnd: 330 });
    expect(f.editor.execute('wall.curve', { wallId: a, radius: 6000 }).ok).toBe(false);
    f.run('wall.removeTaper', { wallIds: [a] });
    expect(f.wall(a).taper).toBeUndefined();
  });
});

describe('STAV-steny-tvar / lichoběžník 2: napojení (základ 24)', () => {
  it('roh L s rovnou stěnou: vrstvy bez děr a překryvů, pokos přes šikmý líc', () => {
    const f = fixture();
    const a = f.line(vec(5000, 0), vec(0, 0), { thicknessStart: 300, thicknessEnd: 450 });
    const b = f.line(vec(0, 0), vec(0, 5000), { connections: [{ end: 'start', wallId: a, at: 'ATEND' }] });
    for (const g of allWallGeometry(f.model, f.storeyId).values())
      expect(layersArea(g)).toBeCloseTo(outlineArea(g), 3);
    // Vnější roh: A u rohu 450 (y −450), B 300 (x −300) → roh vyplněn až do (−300, −450).
    expect(ownerAt(f, vec(-290, -440))).toBe('Zdivo keramické');
    expect(ownerAt(f, vec(-310, -100))).toBe('');
    expect(wallAt(f, vec(-100, -400))).toBe(a);
    expect(wallAt(f, vec(-250, -50))).toBe(b);
  });

  it('T na šikmý líc: napojená stěna dojede přesně k šikmému líci', () => {
    const { f, a } = tapered();
    const b = f.line(vec(2500, 3000), vec(2500, 0), {
      connections: [{ end: 'end', wallId: a, at: 'ATPATH' }],
    });
    const gb = wallGeometry(f.model, f.wall(b));
    // B leží v x 2500..2800, šikmý líc tam má y 375..366; B končí přesně na něm.
    expect(minY(gb.outline)).toBeCloseTo(366, 6);
    expect(maxY(gb.outline.filter((p) => p.y < 1000))).toBeCloseTo(375, 6);
    expect(wallAt(f, vec(2600, 368))).toBe(a);
    expect(wallAt(f, vec(2600, 376))).toBe(b);
    expect(totalArea(f)).toBeGreaterThan(0);
  });

  it('volný konec se zateplením: omítky obalí čelo a sledují šikmý líc', () => {
    const { f, a } = tapered('Nosná zeď 330');
    void a;
    const g = [...allWallGeometry(f.model, f.storeyId).values()][0];
    expect(g && layersArea(g)).toBeCloseTo(g ? outlineArea(g) : 0, 3);
  });
});

describe('STAV-steny-tvar / lichoběžník 3: úpravy', () => {
  it('rozdělení zachová tloušťky v místě řezu, sloučení vrátí původní lichoběžník', () => {
    const { f, a } = tapered();
    const [b] = f.run('wall.split', { wallId: a, point: vec(2000, 0) });
    expect(wallThicknesses(f.model, f.wall(a))).toEqual({ start: 450, end: 390 });
    expect(wallThicknesses(f.model, f.wall(b as string))).toEqual({ start: 390, end: 300 });
    f.run('wall.deleteNode', { wallId: a, end: 'end' });
    expect(wallThicknesses(f.model, f.wall(a))).toEqual({ start: 450, end: 300 });
  });

  it('kopie a zrcadlení nesou lichoběžník (tloušťky na koncích zůstanou)', () => {
    const { f, a } = tapered();
    const [c] = f.run('wall.copy', {
      wallIds: [a],
      transforms: [{ kind: 'mirror', a: vec(0, 2000), b: vec(1, 2000) }],
    });
    expect(wallThicknesses(f.model, f.wall(c as string))).toEqual({ start: 450, end: 300 });
  });

  it('otvor v šikmé stěně vyřízne lichoběžník vrstvy (ostění kolmo na referenční čáru)', () => {
    const { f, a } = tapered();
    const before = layersArea(wallGeometry(f.model, f.wall(a)));
    f.run('opening.create', { wallId: a, offset: 2000, width: 1000 });
    const after = layersArea(wallGeometry(f.model, f.wall(a)));
    expect(before - after).toBeCloseTo(1000 * 375, 0);
    expect(maxY(wallGeometry(f.model, f.wall(a)).outline)).toBeCloseTo(450, 3);
  });
});
