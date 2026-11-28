// Stavební díly scén krovu (S4a): vymyšlený dům 10 × 8 m, sedlová střecha 45°, nadezdívka 800, strop pod
// půdou; stávající vaznicová soustava s dvojitou stojatou stolicí. Konce jsou navázané (požadavek uživatele
// 2026-11-28): krokve a vaznice podle střechy (okap, hřeben, štít), sloupky ke stropu a k vaznicím, pásky
// ke sloupku a vaznici, kleštiny ke krokvím. Jen příkazy z registru.
import { vec } from '../geometry/index.ts';
import type { Beam } from '../beam/types.ts';
import type { SampleContext } from './types.ts';

export const SPAN = 8000;
export const LENGTH = 10000;
export const KNEE = 800;
export const PURLIN_Y = [2000, 6000];
export const TRUSS_X = [2500, 5500, 8500];
/** Spodní líc krokví (ref. rovina) nad podlažím v místě y: sklon 45°, ref. čára na vnějším líci zdi. */
export const under = (y: number) => KNEE + Math.min(y, SPAN - y);

export interface Frame {
  readonly roofId: string;
  readonly slabId: string;
  readonly purlins: string[];
}

const beam = (c: SampleContext, p: Record<string, unknown>) =>
  c.run('beam.create', { storeyId: c.storeyId, status: 'existing', ...p })[0] as string;

/** Zdi s nadezdívkou, strop pod půdou a střecha se štíty (bez krovu). */
export function shell(c: SampleContext): { roofId: string; slabId: string } {
  const typeId = Object.values(c.model.roofTypes).find((t) => t.mark === 'R1')?.id ?? '';
  const height = { baseStoreyId: c.storeyId, baseOffset: 0, top: { kind: 'height', value: KNEE } };
  const wallIds = c.run('wall.chain', {
    storeyId: c.storeyId,
    typeId: c.type('Zdivo 300'),
    points: [vec(0, 0), vec(LENGTH, 0), vec(LENGTH, SPAN), vec(0, SPAN)],
    closed: true,
    height,
    status: 'existing',
  });
  const rect = { a: vec(0, 0), b: vec(LENGTH, SPAN) };
  const [roofId = ''] = c.run('roof.create', {
    storeyId: c.storeyId,
    typeId,
    rect,
    shape: 'gable',
    slope: 45,
    refOffset: KNEE,
  });
  c.run('wall.attachRoof', { wallIds, roofId });
  const slab = {
    storeyId: c.storeyId,
    typeId: c.slabType('ŽB strop 250'),
    rect,
    topOffset: 0,
    status: 'existing',
  };
  const [slabId = ''] = c.run('slab.create', slab);
  return { roofId, slabId };
}

/** Shell, pozednice a středové vaznice. */
export function frame(c: SampleContext): Frame {
  const { roofId, slabId } = shell(c);
  for (const y of [150, SPAN - 150])
    beam(c, {
      role: 'wallplate',
      start: { x: 0, y, z: KNEE },
      end: { x: LENGTH, y, z: KNEE },
      vAlign: 'bottom',
    });
  const purlins = PURLIN_Y.map((y) =>
    beam(c, {
      role: 'purlin',
      start: { x: 0, y, z: under(y) },
      end: { x: LENGTH, y, z: under(y) },
      vAlign: 'top',
    }),
  );
  return { roofId, slabId, purlins };
}

/** Krokve po 1 m (pár = levá a pravá), zakončené podle střechy (okap a hřeben). */
export function rafters(c: SampleContext, f: Frame): string[] {
  const cut = { kind: 'roof', roofId: f.roofId };
  const pair = [-500, SPAN + 500].map((y) =>
    beam(c, {
      role: 'rafter',
      start: { x: 500, y, z: under(y < 0 ? 0 : SPAN) - 500 },
      end: { x: 500, y: SPAN / 2, z: under(SPAN / 2) },
      vAlign: 'bottom',
      startCut: cut,
      endCut: cut,
    }),
  );
  return [...pair, ...c.run('selection.copyArray', { beamIds: pair, vector: { x: 1000, y: 0 }, count: 9 })];
}

/** Krokve v rovině x (levá, pravá) – pro kleštiny plné vazby. */
function raftersAt(c: SampleContext, x: number): (Beam | undefined)[] {
  const rs = Object.values(c.model.elements).filter(
    (e): e is Beam => e.category === 'beam' && e.role === 'rafter' && Math.abs(e.start.x - x) < 1,
  );
  return [rs.find((r) => r.start.y < SPAN / 2), rs.find((r) => r.start.y > SPAN / 2)];
}

/** Plná vazba v rovině x: sloupky (strop → vaznice), pásky do Y (sloupek → vaznice), párové kleštiny. */
export function fullTruss(c: SampleContext, x: number, f: Frame) {
  PURLIN_Y.forEach((y, i) => {
    const purlin = f.purlins[i] as string;
    const top = under(y) - 200;
    const post = beam(c, {
      role: 'post',
      start: { x, y, z: 0 },
      end: { x, y, z: top - 50 },
      startCut: { kind: 'element', elementId: f.slabId },
      endCut: { kind: 'element', elementId: purlin },
    });
    for (const dx of [-900, 900])
      beam(c, {
        role: 'brace',
        start: { x: x + Math.sign(dx) * 100, y, z: top - 900 },
        end: { x: x + dx, y, z: top - 60 },
        startCut: { kind: 'element', elementId: post },
        endCut: { kind: 'element', elementId: purlin },
      });
  });
  const z = under(PURLIN_Y[0] as number) - 450;
  const y0 = z - KNEE - 150;
  const [left, right] = raftersAt(c, x);
  const toRafter = (r: Beam | undefined) => r && { kind: 'element', elementId: r.id, side: 'far' };
  for (const dx of [-100, 100])
    beam(c, {
      role: 'collar',
      start: { x: x + dx, y: y0, z },
      end: { x: x + dx, y: SPAN - y0, z },
      ...(left && { startCut: toRafter(left) }),
      ...(right && { endCut: toRafter(right) }),
    });
}

/** Řez A napříč krovem v rovině x (styl Projekt). */
export function sectionAt(c: SampleContext, x: number) {
  const styleId = Object.values(c.model.display.styles).find((s) => s.name === 'Projekt')?.id;
  c.run('section.create', { start: vec(x, -2000), end: vec(x, SPAN + 2000), styleId });
}
