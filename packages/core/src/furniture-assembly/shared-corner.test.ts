// Pokos soklu v rohu dvou sestav (navrh-nozky S7, etapa 1).
import { describe, expect, it } from 'vitest';
import { cabinetSolids } from '../cabinet/solids.ts';
import type { Cabinet } from '../cabinet/types.ts';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';

const P = 'navrh-nozky 3.2 / S7';

/** Linka A po ose x (0–1800, čelo dolů) a kolmá linka B od jejího pravého konce dolů (čelo doleva). */
function corner(style: string, gapB = 0) {
  const f = fixture();
  const make = (x: number, y: number, angle: number, width: number) =>
    f.run('cabinet.create', {
      ...{ storeyId: f.storeyId, point: vec(x, y), angle, width, height: 820, depth: 560 },
      ...{ plinth: 100, doors: 1, plinthStyle: style },
    })[0] as string;
  const line = (ids: string[]) => {
    const [aid] = f.run('assembly.create', { memberIds: ids });
    return f.run('assembly.addSharedPart', { assemblyId: aid, kind: 'plinth', returns: 'none' })[0] as string;
  };
  const a = line([make(0, 0, 0, 900), make(900, 0, 0, 900)]);
  const one = f.model.cabinets[a] as Cabinet;
  const alone = one.boards[0]!.length;
  // Čelo B míří doleva: osa x skříně míří dolů, y (hloubka) doprava.
  const b = line([make(1240, -gapB, 270, 600)]);
  const cab = (id: string) => f.model.cabinets[id] as Cabinet;
  return { f, a, b, alone, cab };
}

describe('roh soklu dvou sestav', () => {
  it(`${P}: sokly dvou kolmých linek se v rohu sejdou na pokos, dlouhá strana o tloušťku za rohem líců`, () => {
    const r = corner('legs');
    expect(r.alone).toBe(1800);
    const [pa, pb] = [r.cab(r.a).boards[0]!, r.cab(r.b).boards[0]!];
    // Líc B je 50 za čelem (x = 1290), A končí 1290 + 16; B sahá od y = 50 + 16 dolů po −600.
    expect([pa.length, pa.miter]).toEqual([1306, { end: 'inner' }]);
    expect([Math.round(pb.length), pb.miter]).toEqual([666, { start: 'inner' }]);
    // Tělesa se v rohu nepřekrývají: líc A končí o 16 dřív než jeho zadní strana.
    const xs = cabinetSolids(r.f.model, r.cab(r.a))
      .flatMap((s) => s.faces.flat())
      .map((q) => [Math.round(q.x), Math.round(q.y)]);
    expect(Math.max(...xs.filter((q) => q[1] === 50).map((q) => q[0]!))).toBe(1290);
    expect(Math.max(...xs.filter((q) => q[1] === 66).map((q) => q[0]!))).toBe(1306);
  });

  it(`${P}: roh zmizí, když se linka odsune nebo smaže – sokl má zase celou délku a kolmý konec`, () => {
    const far = corner('recessed', 900);
    expect(far.cab(far.a).boards[0]).toMatchObject({ length: 1800 });
    const r = corner('flush');
    expect(r.cab(r.a).boards[0]!.miter).toEqual({ end: 'inner' });
    r.f.run('assembly.removeSharedPart', { ids: [r.b] });
    expect(r.cab(r.a).boards[0]!.length).toBe(1800);
    expect(r.cab(r.a).boards[0]!.miter).toBeUndefined();
  });
});
