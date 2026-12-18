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

const fix = (f: ReturnType<typeof scene>['f'], x: CabinetClash) => f.run(x.fix.command, x.fix.args);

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
    expect(hit!.fix.args.position).toEqual({ x: 1000, y: 0 });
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
