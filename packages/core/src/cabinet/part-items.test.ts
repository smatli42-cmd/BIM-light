// Pero, typ čáry a barva položek stylu nábytku v pohledu a řezu (fronta RN2712-1): položka, která díl zapíná,
// ho i kreslí svou čárou; bez vlastního nastavení je kresba jako u ostatních dílců.
import { describe, expect, it } from 'vitest';
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { drawSection } from '../section/draw.ts';
import { fixture } from '../testing/fixture.ts';
import type { Cabinet } from './types.ts';

const N = 'fronta RN2712-1';
const OWN = { pen: 6, color: '#12ab34', lineType: 'dashed-fine' } as const;
const isOwn = ({ stroke: s }: { stroke: Stroke }) =>
  s.pen === OWN.pen && s.color === OWN.color && s.lineType === OWN.lineType;
type F = ReturnType<typeof fixture>;

const cabinet = (f: F, p: object): Id =>
  f.run('cabinet.create', {
    ...{ storeyId: f.storeyId, point: vec(0, 0), width: 1200, height: 2000, depth: 600 },
    ...p,
  })[0]!;
const board = (f: F, id: Id, role: string) =>
  (f.model.cabinets[id] as Cabinet).boards.find((b) => b.role === role)!.id;

const FRONT: [Vec2, Vec2, string] = [vec(-300, -800), vec(1500, -800), 'elevation'];
const across = (x: number): [Vec2, Vec2, string] => [vec(x, 1200), vec(x, -1200), 'section'];

/** Díl, který položka kreslí: jak vznikne a odkud je vidět. */
const CASES: Record<string, { make: (f: F) => Id; cut: [Vec2, Vec2, string] }> = {
  'cabinet.viewTrack': {
    make(f) {
      const id = cabinet(f, { plinth: 0, doors: 2 });
      f.run('cabinet.setSliding', { cabinetId: id, sliding: {} });
      return id;
    },
    cut: across(-50),
  },
  'cabinet.viewRoller': {
    make(f) {
      const id = cabinet(f, { plinth: 0, doors: 2 });
      f.run('cabinet.setSliding', { cabinetId: id, sliding: {} });
      return id;
    },
    cut: across(20),
  },
  'cabinet.viewLegs': {
    make: (f) => cabinet(f, { plinth: 100, doors: 1, plinthStyle: 'legs' }),
    cut: across(20),
  },
  'cabinet.viewClips': {
    make: (f) => cabinet(f, { plinth: 100, doors: 1, plinthStyle: 'legs' }),
    cut: across(20),
  },
  'cabinet.viewShapes': {
    make: (f) =>
      f.run('cabinet.createTable', {
        ...{ storeyId: f.storeyId, point: vec(0, 0), width: 1200, depth: 700, height: 750 },
        ...{ base: 'frame', template: 'rhs-40x40' },
      })[0]!,
    cut: FRONT,
  },
  'cabinet.viewGraphics': {
    make(f) {
      const id = cabinet(f, { doors: 1 });
      f.run('cabinet.addGraphic', { cabinetId: id, host: board(f, id, 'door'), symbol: 'plast' });
      return id;
    },
    cut: FRONT,
  },
  'cabinet.viewUpholstery': {
    make(f) {
      const id = cabinet(f, { doors: 1 });
      const part = { part: { template: 'upholstery-diamonds' }, params: { podklad: 12 } };
      f.run('cabinet.addFitting', { cabinetId: id, kind: 'upholstery', host: board(f, id, 'door'), ...part });
      return id;
    },
    cut: FRONT,
  },
};

/** Čáry bez zakrytých dílců: ty se pod plnou hranou nekreslí, takže závisí na typu čáry nad nimi. */
const lines = (ps: readonly Primitive[]) =>
  ps.flatMap((p) =>
    p.kind === 'line' && !p.source.role.startsWith('skrytý') ? [{ at: p.points, stroke: p.stroke }] : [],
  );

describe(`${N}: položky stylu nábytku v řezu a pohledu`, () => {
  for (const [key, { make, cut }] of Object.entries(CASES))
    it(`${N}: ${key} – vlastní pero, typ čáry a barva se použijí jen na svůj díl`, () => {
      const f = fixture();
      make(f);
      const [start, end, kind] = cut;
      const sid = f.run('section.create', { start, end, direction: 'left', kind })[0]!;
      const draw = (item: object) => {
        const s = f.model.sections[sid]!;
        const local = { ...s.local, detail: 'fine' as const, items: { [key]: { visible: true, ...item } } };
        const m: Model = { ...f.model, sections: { ...f.model.sections, [sid]: { ...s, local } } };
        return lines(drawSection(m, sid).primitives);
      };
      const [plain, own] = [draw({}), draw(OWN)];
      const [changed, rest] = [own.filter(isOwn), own.filter((x) => !isOwn(x))];
      expect(plain.some(isOwn)).toBe(false);
      expect(changed.length).toBeGreaterThan(0);
      expect(rest.length).toBeGreaterThan(0);
      // Změní se jen čáry dílu, který položka kreslí; ostatní zůstanou stejné.
      const text = (x: object) => JSON.stringify(x);
      const before = new Set(plain.map(text));
      expect(rest.filter((x) => !before.has(text(x)))).toEqual([]);
    });
});
