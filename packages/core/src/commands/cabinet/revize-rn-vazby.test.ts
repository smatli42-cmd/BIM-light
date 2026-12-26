// Revize nábytku 2026-12-24 (docs/revize/2026-12-24-nabytek.md, RN-52 až RN-54): typ skříně bez vazeb na
// projekt, výřez při posunu rohu dílce, šablona z dílců po skříni s korpusem.
import { describe, expect, it } from 'vitest';
import { checkIntegrity } from '../../integrity/check.ts';
import { fixture } from '../../testing/fixture.ts';

function setup() {
  const f = fixture();
  const cab = (x: number, o = {}) =>
    f.run('cabinet.create', {
      storeyId: f.storeyId,
      point: { x, y: 0 },
      width: 600,
      height: 870,
      depth: 560,
      plinth: 100,
      ...o,
    })[0] as string;
  const c = (id: string | undefined) => f.model.cabinets[id as string]!;
  const place = (typeId: string | undefined) =>
    f.run('cabinetType.place', { typeId, storeyId: f.storeyId, point: { x: 5000, y: 0 } })[0];
  /** Společný sokl dvou skříněk uložený do knihovny skříní. */
  const plinthType = () => {
    const ids = [cab(0), cab(600)];
    const [a] = f.run('assembly.create', { memberIds: ids, name: 'Linka' });
    const [s] = f.run('assembly.addSharedPart', { assemblyId: a, kind: 'plinth' });
    const [t] = f.run('cabinetType.save', { cabinetId: s, name: 'Sokl' });
    return { ids, s: s as string, t };
  };
  return { f, cab, c, place, plinthType };
}

describe('revize nábytku / RN-52: typ skříně nenese vazby na projekt', () => {
  it('společný sokl vložený z knihovny stojí, kde byl vložen, a nepatří k sestavě', () => {
    const { c, place, plinthType } = setup();
    const n = place(plinthType().t);
    expect(c(n).shared).toBeUndefined();
    expect(c(n).position.x).toBe(5000);
  });

  it('po smazání sestavy se vložený díl neztratí', () => {
    const { f, place, plinthType } = setup();
    const { ids, s, t } = plinthType();
    f.run('selection.delete', { cabinetIds: [...ids, s] });
    const n = place(t);
    expect(Object.keys(f.model.cabinets)).toEqual([n]);
    expect(checkIntegrity(f.model, { errorsOnly: true })).toEqual([]);
  });

  it('skříňka se společným soklem dostane v knihovně zase vlastní sokl', () => {
    const { c, f, place, plinthType } = setup();
    const { ids } = plinthType();
    expect(c(ids[0]).plinthShared).toBe(true);
    const n = place(f.run('cabinetType.save', { cabinetId: ids[0], name: 'Skříňka' })[0]);
    expect(c(n).plinthShared).toBeUndefined();
    expect(c(n).boards.some((b) => b.role === 'plinth')).toBe(true);
  });

  it('vložená skříň z knihovny nezdvojí výkres kusu původní skříně', () => {
    const { f, cab, place } = setup();
    const id = cab(0);
    f.run('pieceDrawing.create', { targetId: id });
    const n = place(f.run('cabinetType.save', { cabinetId: id, name: 'X' })[0]);
    expect(f.model.cabinets[n!]).toBeDefined();
    expect(Object.values(f.model.pieceDrawings).map((d) => d.targetId)).toEqual([id]);
  });
});

describe('revize nábytku / RN-53: hýbe se jen hrana, výřez stojí (základ 25)', () => {
  function withHole(orientation: 'front' | 'side' | 'flat') {
    const s = setup();
    const id = s.cab(0);
    const params = { cabinetId: id, role: 'carcass', orientation, x: 0, y: 0, z: 0, length: 800, width: 600 };
    const [boardId] = s.f.run('cabinet.addBoard', params);
    s.f.run('cutout.add', { cabinetId: id, boardId, shape: 'circle', x: 400, y: 300, width: 50 });
    const at = () => {
      const b = s.c(id).boards.find((x) => x.id === boardId)!;
      const k = b.cutouts![0]!;
      const [u, v] = orientation === 'front' ? [b.x, b.z] : orientation === 'side' ? [b.y, b.z] : [b.x, b.y];
      return [u + k.x, v + k.y];
    };
    return { ...s, id, boardId, at };
  }

  it.each([
    ['front', 'x0', 'z0'],
    ['side', 'y0', 'z0'],
    ['flat', 'x0', 'y0'],
  ] as const)('dílec %s: tah hrany %s a %s nechá otvor na místě', (orientation, u, v) => {
    const { f, id, boardId, at } = withHole(orientation);
    f.run('cabinet.setBoardEdge', { cabinetId: id, boardId, edge: u, value: 100 });
    expect(at()).toEqual([400, 300]);
    f.run('cabinet.setBoardEdge', { cabinetId: id, boardId, edge: v, value: 50 });
    expect(at()).toEqual([400, 300]);
    f.run('cabinet.setBoardEdge', { cabinetId: id, boardId, edge: `${u[0]}1`, value: 700 });
    expect(at()).toEqual([400, 300]);
  });

  it('nový obrys posune roh dílce, otvor zůstane', () => {
    const { f, id, boardId, at } = withHole('front');
    const points = [
      { x: 100, y: 0 },
      { x: 800, y: 0 },
      { x: 800, y: 600 },
      { x: 200, y: 600 },
      { x: 100, y: 500 },
    ];
    f.run('cabinet.setBoardOutline', {
      cabinetId: id,
      boardId,
      contour: { points, bulges: [0, 0, 0, 0, 0] },
    });
    expect(at()).toEqual([400, 300]);
  });
});

describe('revize nábytku / RN-54: police a deska na stěnu ze šablony', () => {
  it('po skříni s korpusem nezůstanou posuvné dveře ani kóty k dílcům, volná kóta ano', () => {
    const { f, cab, c } = setup();
    const id = cab(0, { width: 1800, height: 2200 });
    const dim = (points: unknown[], attach: boolean) =>
      f.run('cabinet.addDim', { cabinetId: id, view: 'front', points, offset: -200, attach });
    dim(
      [
        { x: 0, y: 0 },
        { x: 1800, y: 0 },
      ],
      true,
    );
    dim(
      [
        { x: 5, y: 7 },
        { x: 905, y: 7 },
      ],
      false,
    );
    f.run('cabinet.setSliding', { cabinetId: id, sliding: { leaves: 2 } });
    f.run('cabinet.fromTemplate', { cabinetId: id, template: 'shelf-wall' });
    expect(c(id).sliding).toBeUndefined();
    expect(c(id).dims).toHaveLength(1);
    expect(c(id).dims?.[0]?.anchors).toBeUndefined();
  });
});
