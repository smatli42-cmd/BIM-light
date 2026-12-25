// Povrch místnosti v ostění okna (navrh-nastaveni-zobrazeni, etapa O1): k rámu, i v oblouku a v ozubu.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { fillPlace } from '../window/place.ts';
import { roomSurfaces } from './surfaces.ts';

const [W, H, P] = [1000, 1500, 15];

function scene(template: string, type?: Record<string, unknown>) {
  const f = fixture();
  const typeId = f.type('Obvodová zateplená 465');
  const [bottom] = f.run('wall.rectangle', {
    storeyId: f.storeyId,
    typeId,
    a: vec(0, 0),
    b: vec(4000, 3000),
  });
  const [room] = f.run('room.create', { storeyId: f.storeyId, point: vec(2000, 1500) });
  const [id, t] = f.run('window.place', { wallId: bottom, template, offset: 1000 });
  f.run('windowType.update', { typeId: t, width: W, height: H, sills: { inner: { on: true } }, ...type });
  const surfaces = () => roomSurfaces(f.model, f.model.rooms[room!]!);
  // Okno je uprostřed stěny, hloubka ostění je z obou stran stejná.
  const p = fillPlace(f.model, f.model.openings[id!]!)!;
  return { f, id: id!, depth: p.frameDepth, surfaces };
}

const areaOf = (s: ReturnType<typeof scene>, place: string, part?: string) =>
  s
    .surfaces()
    .filter((x) => x.place === place && (!part || x.jambPart === part))
    .reduce((a, x) => a + x.area, 0);

describe('navrh-nastaveni-zobrazeni / ostění: povrch místnosti v ostění', () => {
  it('navrh-nastaveni-zobrazeni / ostění: obdélníkové okno – boky, nadpraží a parapet k rámu, světlost po omítce', () => {
    const s = scene('okno-1k');
    const d = s.depth;
    expect(d).toBe(207.5);
    expect(areaOf(s, 'jamb')).toBeCloseTo((2 * (H - P) + 2 * (W - 2 * P)) * d, 3);
    const whole = scene('okno-1k');
    whole.f.run('opening.delete', { openingIds: [whole.id] });
    expect(areaOf(whole, 'wall') - areaOf(s, 'wall')).toBeCloseTo((W - 2 * P) * (H - P), 3);
  });

  it('navrh-nastaveni-zobrazeni / ostění: oblouk – 24 plošek oblouku, plocha sedí s ručním výpočtem', () => {
    const s = scene('okno-oblouk');
    const d = s.depth;
    const head = s.surfaces().filter((x) => x.jambPart === 'head');
    expect(head).toHaveLength(24);
    // Líc omítky 15 mm uvnitř hrany: svislé boky do paty oblouku, oblouk po 24 úsečkách, rovný parapet.
    const r = W / 2 - P / Math.cos(Math.PI / 48);
    const arc = 24 * 2 * r * Math.sin(Math.PI / 48);
    const total = areaOf(s, 'jamb');
    expect(total / d).toBeCloseTo(2 * (H - W / 2) + arc + (W - 2 * P), 0);
    const hole = (W - 2 * P) * (H - W / 2) + 12 * r * r * Math.sin(Math.PI / 24);
    const whole = scene('okno-oblouk');
    whole.f.run('opening.delete', { openingIds: [whole.id] });
    expect((areaOf(whole, 'wall') - areaOf(s, 'wall')) / 1e4).toBeCloseTo(hole / 1e4, 1);
  });

  it('navrh-nastaveni-zobrazeni / ostění: ozub – ostění má i čelo ozubu a normály míří do otvoru', () => {
    const rebate = { kind: 'rebate', width: 60, depth: 50 };
    const s = scene('okno-1k', { reveals: { exterior: rebate, interior: rebate } });
    const plain = areaOf(scene('okno-1k'), 'jamb');
    const total = areaOf(s, 'jamb');
    // Navíc čelo ozubu (rozdíl světlostí) a o 6 × 60 mm delší obvod; omítka na čele ozub změlčí na 50 − 15 mm.
    const face = (W + 120 - 2 * P) * (H + 60 - P) - (W - 2 * P) * (H - P);
    expect(total - plain).toBeCloseTo(face + (50 - P) * 6 * 60, 0);
    for (const x of s.surfaces().filter((q) => q.place === 'jamb')) {
      const n = x.frame.kind === 'plane' ? x.frame.normal : { x: 0, y: 0, z: 0 };
      expect(Math.hypot(n.x, n.y, n.z)).toBeCloseTo(1, 6);
      if (x.jambPart === 'sill') expect(n.z).toBeCloseTo(1, 6);
    }
  });
});
