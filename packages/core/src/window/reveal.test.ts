// Ostění okna: změna v typu příkazem se propíše do půdorysu (obrys otvoru ve stěně) i do 3D (výřez stěny) –
// připomínka uživatele 2026-12-10 „u ostění se nestane vůbec nic … v půdorysu ani ve 3D“.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { openingCuts3d } from '../reveal/solid.ts';
import { fixture } from '../testing/fixture.ts';
import { wallSection } from '../wall/queries.ts';
import { drawView } from '../view/draw-view.ts';
import { fillPlanSlice, profileOf } from './cut.ts';
import { fillPlace } from './place.ts';

const WALL_TYPES = Object.values(fixture().model.wallTypes).map((t) => t.name);

function setup(wallType: string) {
  const f = fixture();
  const w = f.line(vec(0, 0), vec(6000, 0), { typeId: f.type(wallType) });
  const [o, t] = f.run('window.place', { wallId: w, template: 'okno-1k', offset: 2000, openSide: 'ref' });
  const id = o as string;
  // Půdorys stěny u otvoru (výplně a čáry vrstev, které nese stěna, ne okno).
  const plan = () =>
    JSON.stringify(drawView(f.model, f.viewId).primitives.filter((p) => p.source.elementId === w));
  const cut3d = () => {
    const { cutters } = openingCuts3d(f.model, f.model.openings[id]!, f.wall(w));
    return JSON.stringify(wallSection(f.model, f.wall(w)).layers.map((_, i) => cutters(i)));
  };
  return { f, typeId: t as string, plan, cut3d };
}

describe('připomínka uživatele 2026-12-10: ostění vně i uvnitř mění půdorys i 3D stěny', () => {
  it('okna-dveře 11: knihovna má víc typů stěn (jednovrstvé i vrstvené)', () => {
    expect(WALL_TYPES.length).toBeGreaterThan(2);
  });
  for (const wallType of WALL_TYPES)
    for (const side of ['exterior', 'interior'] as const)
      for (const kind of ['rebate', 'splay'] as const)
        it(`okna-dveře 11: ${wallType}, ostění ${side} → ${kind} změní obrys otvoru v půdorysu i výřez ve 3D`, () => {
          const { f, typeId, plan, cut3d } = setup(wallType);
          const [p0, c0] = [plan(), cut3d()];
          f.run('windowType.update', { typeId, reveals: { [side]: { kind } } });
          const [p1, c1] = [plan(), cut3d()];
          // Stěna z půdorysu nezmizí (dřív u jednovrstvé stěny se šikmým ostěním) a obrys se změní.
          expect(p1, 'půdorys – stěna zůstane').not.toBe('[]');
          expect(p1, 'půdorys').not.toBe(p0);
          expect(c1, '3D').not.toBe(c0);
          // A rozměr ostění se taky projeví.
          f.run('windowType.update', { typeId, reveals: { [side]: { width: 120 } } });
          expect(plan(), 'půdorys – stěna zůstane').not.toBe('[]');
          expect(plan(), 'půdorys – šířka').not.toBe(p1);
          expect(cut3d(), '3D – šířka').not.toBe(c1);
        });
});

describe('připomínka uživatele 2026-12-10 (obrázek 1): zalomené ostění rozšíří otvor do stěny, ne stěnu do otvoru', () => {
  for (const side of ['exterior', 'interior'] as const)
    it(`okna-dveře 11: ostění ${side} zalomené – otvor je u líce širší o ozub, stěna nikde nezasahuje do otvoru`, () => {
      const { f, typeId } = setup('Obvodová zateplená 465');
      const op = () => Object.values(f.model.openings)[0]!;
      f.run('windowType.update', { typeId, reveals: { [side]: { kind: 'rebate', width: 40 } } });
      const p = fillPlace(f.model, op())!;
      const pr = profileOf(p);
      // Na každé hloubce je otvor aspoň tak široký jako stavební otvor (žádný kus stěny dovnitř).
      for (const v of pr.samples) {
        const d = pr.delta(v);
        expect(d.left, `v=${v}`).toBeGreaterThanOrEqual(0);
        expect(d.right, `v=${v}`).toBeGreaterThanOrEqual(0);
      }
      // U líce zalomené strany je otvor širší o ozub na obě strany; u rámu je stavební otvor.
      const face = side === 'exterior' ? 1 : p.thickness - 1;
      const frame = side === 'exterior' ? p.frameDepth + 1 : p.frameDepth + p.type.frame.depth - 1;
      expect(pr.delta(face)).toMatchObject({ left: 40, right: 40 });
      expect(pr.delta(frame)).toMatchObject({ left: 0, right: 0 });
      // Obrys otvoru v půdorysu: širší než světlost o 2 × 40.
      const xs = fillPlanSlice(f.model, op(), 1500)!.poly.map((q) => q.x);
      expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(p.width + 80, 0);
    });

  it('okna-dveře 11: bezrámové okno dál zužuje otvor o rám (stěna přes celý rám)', () => {
    const { f, typeId } = setup('Obvodová zateplená 465');
    f.run('windowType.update', { typeId, frameless: true });
    const p = fillPlace(f.model, Object.values(f.model.openings)[0]!)!;
    expect(profileOf(p).delta(1).left).toBe(-p.type.frame.width);
  });
});
