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
      const o = s.f.model.openings[s.id]!;
      const at = x.frame.kind === 'plane' ? x.frame.origin.x : 0;
      if (x.jambPart === 'left' || x.jambPart === 'right')
        expect(n.x).toBeCloseTo(Math.sign(o.offset + o.width / 2 - at), 6);
    }
  });

  it('navrh-nastaveni-zobrazeni / ostění: obklad do 1500 pokryje v šikmém ostění a v oblouku jen část pod 1500', () => {
    for (const [template, splay] of [
      ['okno-1k', 100],
      ['okno-oblouk', 0],
    ] as const) {
      const reveals = splay ? { interior: { kind: 'splay', width: splay } } : {};
      const s = scene(template, { reveals });
      const roomId = Object.keys(s.f.model.rooms)[0]!;
      const whole = areaOf(s, 'jamb');
      const typeId = 'cov-tiling-300x600';
      s.f.run('covering.setZones', {
        roomId,
        zones: [
          { typeId, top: 1500 },
          { typeId: null, top: null },
        ],
      });
      const jambs = s.surfaces().filter((x) => x.place === 'jamb');
      const side = jambs.filter((x) => x.jambPart === 'left' && x.typeId === typeId);
      const sill = s.f.model.openings[s.id]!.sill;
      const deep = Math.hypot(s.depth, splay);
      expect(side.reduce((a, x) => a + x.area, 0) / 1e4).toBeCloseTo(((1500 - sill) * deep) / 1e4, 0);
      expect(jambs.reduce((a, x) => a + x.area, 0) / 1e2).toBeCloseTo(whole / 1e2, 0);
      expect(new Set(jambs.map((x) => x.id)).size).toBe(jambs.length);
    }
  });

  it('navrh-nastaveni-zobrazeni / ostění: část tvarovaného okna nad stropem místnosti se nepočítá', () => {
    const s = scene('okno-oblouk');
    const roomId = Object.keys(s.f.model.rooms)[0]!;
    const sill = s.f.model.openings[s.id]!.sill;
    s.f.run('room.update', { roomId, top: { kind: 'height', value: sill + 800 } });
    expect(areaOf(s, 'jamb', 'left') / 1e3).toBeCloseTo((800 * s.depth) / 1e3, 0);
    expect(areaOf(s, 'jamb', 'head')).toBe(0);
  });
});
