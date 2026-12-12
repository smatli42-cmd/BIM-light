// Předmět v řezu a pohledu z 3D těles (STAV-predmety P2, akceptační list 1).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { drawSection } from '../section/draw.ts';
import { fixture } from '../testing/fixture.ts';

const N = 'STAV-predmety P2 1';

function scene(
  line: { start: { x: number; y: number }; end: { x: number; y: number } },
  kind = 'elevation',
  rotation = 0,
) {
  const f = fixture();
  const [id] = f.run('item.place', { template: 'chair', storeyId: f.storeyId, point: vec(0, 0) });
  if (rotation) f.run('item.update', { itemId: id, rotation });
  const [sid] = f.run('section.create', { ...line, direction: 'left', kind });
  return { f, id: id as string, sid: sid as string };
}

const own = (m: Model, sid: string, id: string) =>
  drawSection(m, sid).primitives.filter((p) => p.source.elementId === id);
const lines = (m: Model, sid: string, id: string) => own(m, sid, id).filter((p) => p.kind === 'line');

const bounds = (m: Model, sid: string, id: string) => {
  const pts = lines(m, sid, id).flatMap((l) => (l.kind === 'line' ? l.points : []));
  const xs = pts.map((p) => Math.round(p.x));
  const ys = pts.map((p) => Math.round(p.y));
  return { u0: Math.min(...xs), u1: Math.max(...xs), z0: Math.min(...ys), z1: Math.max(...ys) };
};

describe(N, () => {
  it(`${N}: pohled na čelo židle – průmět těles 450 × 850 s viditelnými hranami (sedák, opěradlo, nohy)`, () => {
    const { f, id, sid } = scene({ start: vec(-500, -1000), end: vec(1500, -1000) });
    expect(bounds(f.model, sid, id)).toEqual({ u0: 275, u1: 725, z0: 0, z1: 850 });
    expect(lines(f.model, sid, id).length).toBeGreaterThan(3);
  });

  it(`${N}: z boku – průmět v hloubce židle 520`, () => {
    const { f, id, sid } = scene({ start: vec(-1000, 1500), end: vec(-1000, -1500) });
    const b = bounds(f.model, sid, id);
    expect(b.u1 - b.u0).toBe(520);
    expect(b.z1).toBe(850);
  });

  it(`${N}: šikmo natočená židle (45°) je skutečný průmět – šířka (450 + 520) / √2`, () => {
    const { f, id, sid } = scene({ start: vec(-1500, -1500), end: vec(1500, -1500) }, 'elevation', 45);
    const b = bounds(f.model, sid, id);
    expect(Math.abs(b.u1 - b.u0 - (450 + 520) / Math.SQRT2)).toBeLessThan(2);
  });

  it(`${N}: řez přes židli – řezaný kus s obrysem řezu (Rozhodl Code 10), v pohledu jen pohledové hrany`, () => {
    const cutRole = (kind: string) => {
      const { f, id, sid } = scene({ start: vec(-500, -200), end: vec(1500, -200) }, kind);
      return own(f.model, sid, id).filter((p) => p.source.role === 'obrys').length;
    };
    expect(cutRole('section')).toBeGreaterThan(0);
    expect(cutRole('elevation')).toBe(0);
  });

  it(`${N}: předmět mimo délku čáry pohledu se nekreslí`, () => {
    const { f, id, sid } = scene({ start: vec(1000, -1000), end: vec(3000, -1000) });
    expect(lines(f.model, sid, id)).toHaveLength(0);
  });

  it(`${N}: předmět za stěnou (vnější pohled na fasádu) zakryje stěna, před stěnou je vidět`, () => {
    const { f, id, sid } = scene({ start: vec(-1500, -1000), end: vec(1500, -1000) });
    expect(lines(f.model, sid, id).length).toBeGreaterThan(0);
    f.line(vec(-1500, -700), vec(1500, -700));
    // Zůstanou jen hrany spodku nohou v úrovni podlahy – splývají se spodní hranou stěny.
    const above = lines(f.model, sid, id).filter((l) => l.kind === 'line' && l.points.some((p) => p.y > 1));
    expect(above).toHaveLength(0);
  });

  it(`${N}: předmět mimo svislý rozsah pohledu se nekreslí`, () => {
    const { f, id, sid } = scene({ start: vec(-500, -1000), end: vec(1500, -1000) });
    const s = f.model.sections[sid]!;
    const m: Model = { ...f.model, sections: { [sid]: { ...s, range: { bottom: 2000, top: 5000 } } } };
    expect(lines(m, sid, id)).toHaveLength(0);
  });

  it(`${N}: předmět za pozorovatelem se nekreslí`, () => {
    const { f, id, sid } = scene({ start: vec(-500, 1000), end: vec(1500, 1000) });
    expect(lines(f.model, sid, id)).toHaveLength(0);
  });
});
