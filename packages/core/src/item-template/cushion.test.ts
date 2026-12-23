// Měkký prošívaný povrch (docs/STAV-calouneni.md 4): uzavřené sítě, vrstvy, celé dílky na krajích, limit a chyby.
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../covering/frame.ts';
import {
  cutMesh,
  isClosedMesh,
  MAX_TRIANGLES,
  meshVolume,
  rayDepth,
  triangleCount,
  type MeshView,
} from '../mesh/index.ts';
import { polygonsArea } from '../covering/polygon.ts';
import { CUSHION_PATTERNS, type CushionShape } from './cushion-types.ts';
import type { CustomTemplateDef } from './custom-types.ts';
import { evaluateTemplate } from './evaluate-template.ts';
import { flexTemplate } from './flex.ts';

const P = 'STAV-calouneni 4';
const LAYERS = { base: { role: 'board', t: 12 }, cover: { role: 'fabric', t: 2 } };
const one = (shape: Partial<CushionShape>, box: object = {}): CustomTemplateDef => ({
  name: 'Zkouška',
  markPrefix: 'Z',
  params: [],
  roles: ['foam', 'board', 'fabric', 'button', 'cord'].map((key) => ({ key, label: key })),
  parts: [
    {
      ...{ id: 'a', name: 'Sedák', role: 'foam', x: 0, y: 0, z: 0, dx: 1200, dy: 450, dz: 72 },
      ...box,
      shape: { kind: 'cushion', axis: 'z', pattern: 'plain', pitch: 150, depth: 15, radius: 20, ...shape },
    },
  ],
});
const issues = (d: CustomTemplateDef) => evaluateTemplate(d).issues.map((i) => `${i.path}: ${i.message}`);
const solids = (d: CustomTemplateDef) => {
  const e = evaluateTemplate(d);
  expect(e.issues).toEqual([]);
  return e.solids;
};
const role = (d: CustomTemplateDef, r: string) => solids(d).find((s) => s.role === r)!;
const across = (at: number): MeshView => ({ flat: (p) => ({ x: p.x, y: p.z }), depth: (p) => p.y - at });

describe('Měkký povrch jako samostatný tvar', () => {
  it.each(CUSHION_PATTERNS)(`${P}: vzor %s bez vrstev je jedno uzavřené těleso v rozměru dílu`, (pattern) => {
    const [s, ...rest] = solids(one({ pattern }));
    expect(rest).toEqual([]);
    expect(isClosedMesh(s!.mesh!)).toBe(true);
    expect(meshVolume(s!.mesh!)).toBeGreaterThan(0.75 * 1200 * 450 * 72);
    for (const [k, v] of Object.entries({ x: 0, y: 0, z: 0, dx: 1200, dy: 450, dz: 72 }))
      expect(s![k as 'x']).toBeCloseTo(v, 3);
  });

  it.each(['x', 'y', 'z'] as const)(`${P}: osa %s – rovná plocha na začátku osy, líc na konci`, (axis) => {
    const box = { dx: 300, dy: 300, dz: 300 };
    const m = solids(one({ axis, pattern: 'squares', radius: 30 }, box))[0]!.mesh!;
    expect(isClosedMesh(m)).toBe(true);
    const low = m.points.filter((p: Vec3) => p[axis] < 0.01).length;
    const high = m.points.filter((p: Vec3) => p[axis] > 299.99).length;
    expect(low).toBeGreaterThan(20);
    expect(high).toBeGreaterThan(0);
  });

  it(`${P}: vrstvy – podklad, pěna, potah, knoflíky a lem jsou samostatná uzavřená tělesa bez průniku`, () => {
    const d = one({
      ...{ pattern: 'diamonds', ...LAYERS },
      ...{ buttons: { role: 'button', d: 24 }, piping: { role: 'cord', d: 6 } },
    });
    const all = solids(d);
    expect(all.map((s) => s.role)).toEqual(['foam', 'board', 'fabric', 'button', 'cord']);
    for (const s of all) if (s.mesh) expect(isClosedMesh(s.mesh), s.role).toBe(true);
    expect(all.filter((s) => s.inside).map((s) => s.role)).toEqual(['foam', 'board']);
    // Řez: potah + pěna + podklad dají obrys celého kusu, nic se nepřekrývá.
    const cut = (r: string) => polygonsArea(cutMesh(role(d, r).mesh!, across(217)));
    const cover = cut('fabric');
    expect(cover).toBeGreaterThan(1200 * 1.5);
    expect(cover).toBeLessThan(1200 * 4);
    expect(cut('foam')).toBeLessThan((1200 - 4) * (72 - 12 - 2));
    expect(role(d, 'board')).toMatchObject({ x: expect.closeTo(2, 1), dz: 12 });
  });

  it(`${P}: počet dílků vyjde z rozměru a rozteče, krajní dílek je celý`, () => {
    const info = solids(one({ pattern: 'vertical', pitch: 160 }))[0]!.cushion!;
    expect(info.cells).toEqual([8, 1]);
    expect(info.pitch[0]).toBeCloseTo(150, 6);
    const buttons = solids(
      one({ pattern: 'diamonds', pitch: [200, 150], buttons: { role: 'button', d: 20 } }),
    );
    // 6 × 3 dílky: řady po šesti a pěti knoflících střídavě, souměrně k oběma osám.
    expect(buttons[0]!.cushion).toMatchObject({ cells: [6, 3], buttons: 6 * 3 + 5 * 2 });
    const pts = buttons.find((s) => s.role === 'button')!;
    expect(pts.x + pts.dx / 2).toBeCloseTo(600, 0);
  });

  it(`${P}: šev je v hloubce prošití a kanál má plnou tloušťku`, () => {
    const m = role(one({ pattern: 'vertical', pitch: 150 }), 'foam').mesh!;
    const at = (x: number) => Math.max(...m.points.filter((p) => Math.abs(p.x - x) < 0.01).map((p) => p.z));
    expect(at(150)).toBeCloseTo(72 - 15, 3);
    expect(at(225)).toBeCloseTo(72, 3);
  });

  it(`${P}: knoflík sedí v prošití, ale jeho okraj je celý nad potahem (v pohledu celý kroužek)`, () => {
    const d = one({
      ...{ pattern: 'diamonds', pitch: 150, depth: 25, radius: 30, ...LAYERS },
      buttons: { role: 'button', d: 26 },
    });
    const top: MeshView = { flat: (p) => ({ x: p.x, y: p.y }), depth: (p) => -p.z };
    const cloth = rayDepth(role(d, 'fabric').mesh!, top);
    const button = role(d, 'button').mesh!;
    for (const rim of button.edges!)
      for (const i of rim) {
        const p = button.points[i]!;
        expect(p.z).toBeGreaterThan(-cloth(top.flat(p))! + 0.5);
      }
    expect(Math.max(...button.points.map((p) => p.z))).toBeLessThan(72);
  });

  it(`${P}: jemnost se řídí počtem dílků, kus zůstane pod limitem; moc hustý vzor je chyba s radou`, () => {
    const board = { dx: 1800, dy: 1200, dz: 72 };
    const shape = { pattern: 'diamonds', pitch: 200, ...LAYERS, buttons: { role: 'button', d: 24 } } as const;
    const n = solids(one(shape, board)).reduce((s, x) => s + (x.mesh ? triangleCount(x.mesh) : 0), 0);
    expect(n).toBeLessThan(MAX_TRIANGLES);
    expect(issues(one({ ...shape, pitch: 60, radius: 20 }, board)).join()).toMatch(
      /parts\[0\]\.shape\.pitch: prošití 30 × 20 .*rozděl na pole/,
    );
  });

  it(`${P}: chyby mají cestu a mez`, () => {
    expect(issues(one({ radius: 90 }))[0]).toBe(
      'parts[0].shape.radius: zaoblení 90 mm – nejvýš 71 (tloušťka pěny)',
    );
    expect(issues(one({ pattern: 'squares', pitch: 60, radius: 40 }))[0]).toMatch(
      /radius: .*polovina rozteče/,
    );
    expect(issues(one({ pattern: 'squares', depth: 80 }))[0]).toMatch(
      /shape\.depth: prošití 80 mm – nejvýš 71/,
    );
    expect(issues(one({ pattern: 'squares', pitch: 5 }))[0]).toMatch(/shape\.pitch: .*nejméně 20/);
    expect(issues(one({ base: { role: 'board', t: 71 } }))[0]).toMatch(/shape\.base\.t: na pěnu nezbylo/);
    expect(issues(one({ cover: { role: 'fabrik', t: 2 } }))[0]).toMatch(/cover\.role: neznámá role „fabrik“/);
    expect(issues(one({ pattern: 'kára' as never }))[0]).toMatch(/shape\.pattern: vzor „kára“/);
    expect(issues(one({ pattern: 'vertical', buttons: { role: 'button', d: 20 } }))[0]).toMatch(
      /shape\.buttons/,
    );
  });

  it(`${P}: zkouška rozsahů projde i s vrstvou o míře 0`, () => {
    const d = one({ pattern: 'squares', ...LAYERS, base: { role: 'board', t: 'podklad' } }, { dx: 'šířka' });
    const params = [
      { key: 'šířka', label: 'Šířka', unit: 'mm' as const, default: 900, min: 200, max: 1500 },
      { key: 'podklad', label: 'Podklad', unit: 'mm' as const, default: 12, min: 0, max: 30 },
    ];
    expect(JSON.stringify(flexTemplate({ ...d, params }))).not.toContain('parts[0]');
  });
});
