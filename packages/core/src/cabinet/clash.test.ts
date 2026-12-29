// Kolize nábytku (mezera z testu pult recepce přes MCP 2026-12-17, bod 2; vzor stair.check): skříň ve stěně,
// dvě skříně přes sebe, dotyk a horní skříňka nad spodní nejsou kolize; oprava posunem vede ven.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { modelCheck } from '../queries/check.ts';
import { cabinetCheckQuery } from '../queries/cabinet-check.ts';
import { fixture } from '../testing/fixture.ts';
import { cabinetClashes, type CabinetClash } from './clash.ts';

const P = 'STAV-nabytek-atyp / mezery recepce 2';

function scene() {
  const f = fixture();
  const cab = (x: number, y: number, extra: Record<string, unknown> = {}) =>
    f.run('cabinet.create', {
      storeyId: f.storeyId,
      point: vec(x, y),
      width: 1000,
      height: 800,
      depth: 600,
      ...extra,
    })[0] as string;
  return { f, cab };
}

const fix = (f: ReturnType<typeof scene>['f'], x: CabinetClash) => f.run(x.fix!.command, x.fix!.args);

describe('kolize nábytku', () => {
  it(`${P}: skříň zasahuje do stěny → furnitureWall, oprava posune ven a kolize zmizí`, () => {
    const { f, cab } = scene();
    const wall = f.line(vec(-1000, 550), vec(3000, 550));
    const id = cab(0, 0);
    const [hit, ...rest] = cabinetClashes(f.model);
    expect(rest).toEqual([]);
    expect(hit).toMatchObject({ kind: 'furnitureWall', cabinetId: id, otherId: wall });
    expect(hit!.depth).toBeGreaterThan(2);
    expect(hit!.message).toMatch(/zasahuje do stěny o \d+ mm/);
    fix(f, hit!);
    expect(cabinetClashes(f.model)).toEqual([]);
  });

  it(`${P}: dvě skříně přes sebe o 100 mm → furnitureClash s posunem o 100; dotyk není kolize`, () => {
    const { f, cab } = scene();
    cab(0, 0);
    const b = cab(900, 0);
    const [hit] = cabinetClashes(f.model);
    expect(hit).toMatchObject({ kind: 'furnitureClash', cabinetId: b, depth: 100 });
    expect(hit!.fix!.args.position).toEqual({ x: 1000, y: 0 });
    fix(f, hit!);
    expect(cabinetClashes(f.model)).toEqual([]);
  });

  it(`${P}: horní skříňka nad spodní (jiná výška) se nehlásí`, () => {
    const { f, cab } = scene();
    cab(0, 0);
    cab(0, 0, { elevation: 1450 });
    expect(cabinetClashes(f.model)).toEqual([]);
  });

  it(`${P}: model.check (panel Kontrola) i dotaz cabinet.check hlásí totéž; klik vybere skříň i stěnu`, () => {
    const { f, cab } = scene();
    const wall = f.line(vec(-1000, 550), vec(3000, 550));
    const id = cab(0, 0);
    const issues = modelCheck.run(f.model, {}).filter((i) => i.kind === 'furnitureWall');
    expect(issues.map((i) => i.wallIds)).toEqual([[id, wall]]);
    expect(cabinetCheckQuery.run(f.model, { cabinetId: id })).toHaveLength(1);
  });
});

describe('kolize nábytku – skříňka pod deskou (mezery recepce 3, bod 1)', () => {
  const R = 'STAV-nabytek-atyp / mezery recepce 3';
  const table = (f: ReturnType<typeof scene>['f']) =>
    f.run('cabinet.createTable', {
      storeyId: f.storeyId,
      point: vec(0, 0),
      ...{ width: 1600, depth: 800, height: 750, base: 'frame', template: 'rhs-40x40' },
    })[0] as string;

  it(`${R} 1: skříňka pod deskou stolu (mezi nohama) není kolize`, () => {
    const { f, cab } = scene();
    table(f);
    cab(400, 150, { width: 500, depth: 500, height: 600 });
    expect(cabinetClashes(f.model)).toEqual([]);
  });

  it(`${R} 1: skříňka zasahující do nohy stolu – kolize jen o přesah, oprava ji nevysune zpod desky`, () => {
    const { f, cab } = scene();
    table(f);
    const id = cab(60, 60, { width: 500, depth: 500, height: 600 });
    const [hit, ...rest] = cabinetClashes(f.model);
    expect(rest).toEqual([]);
    expect(hit).toMatchObject({ kind: 'furnitureClash', cabinetId: id });
    expect(hit!.depth).toBeLessThan(60);
    fix(f, hit!);
    expect(cabinetClashes(f.model)).toEqual([]);
    const p = f.model.cabinets[id]!.position;
    expect(Math.abs(p.x - 60) + Math.abs(p.y - 60)).toBeLessThan(60);
  });
});

describe('kolize nábytku – stěna s okny (zkušební stavby 8-2)', () => {
  const wall = (f: ReturnType<typeof scene>['f']) => {
    const id = f.line(vec(-4000, 550), vec(6000, 550));
    f.run('opening.create', { wallId: id, center: vec(500, 550), width: 1500, height: 1500, sill: 900 });
    return id;
  };

  for (const [where, x] of [
    ['před oknem (kratší kus zdi)', -3000],
    ['pod oknem', 0],
  ] as const)
    it(`zkušební stavby 8-2: skříň zasahuje do stěny ${where} → furnitureWall`, () => {
      const { f, cab } = scene();
      const [w, id] = [wall(f), cab(x, 0)];
      expect(cabinetClashes(f.model)).toMatchObject([{ kind: 'furnitureWall', cabinetId: id, otherId: w }]);
    });

  it('zkušební stavby 8-2: police celá v okenním otvoru se nehlásí', () => {
    const { f, cab } = scene();
    wall(f);
    cab(0, 0, { elevation: 950 });
    expect(cabinetClashes(f.model)).toEqual([]);
  });
});
