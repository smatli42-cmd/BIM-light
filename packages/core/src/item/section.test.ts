// Předmět v řezu a pohledu (STAV-predmety P1, akceptační list 5).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { drawSection } from '../section/draw.ts';
import type { Detail } from '../style/types.ts';
import { fixture } from '../testing/fixture.ts';

const N = 'STAV-predmety P1 5';

function scene(line: { start: { x: number; y: number }; end: { x: number; y: number } }, kind = 'elevation') {
  const f = fixture();
  const [id] = f.run('item.place', { template: 'chair', storeyId: f.storeyId, point: vec(0, 0) });
  const [sid] = f.run('section.create', { ...line, direction: 'left', kind });
  return { f, id: id as string, sid: sid as string };
}

const withDetail = (m: Model, sid: string, detail: Detail): Model => {
  const s = m.sections[sid]!;
  return { ...m, sections: { ...m.sections, [sid]: { ...s, local: { ...s.local, detail } } } };
};

const lines = (m: Model, sid: string, id: string) =>
  drawSection(m, sid).primitives.flatMap((p) => (p.source.elementId === id && p.kind === 'line' ? [p] : []));

const bounds = (ls: ReturnType<typeof lines>) => {
  const pts = ls.flatMap((l) => l.points);
  const xs = pts.map((p) => Math.round(p.x));
  const ys = pts.map((p) => Math.round(p.y));
  return { u0: Math.min(...xs), u1: Math.max(...xs), z0: Math.min(...ys), z1: Math.max(...ys) };
};

describe(N, () => {
  it(`${N}: pohled na čelo židle – hrubá = obrys 450 × 850, střední a jemná značka zepředu`, () => {
    const { f, id, sid } = scene({ start: vec(-500, -1000), end: vec(1500, -1000) });
    const coarse = lines(withDetail(f.model, sid, 'coarse'), sid, id);
    expect(coarse).toHaveLength(1);
    expect(bounds(coarse)).toEqual({ u0: 275, u1: 725, z0: 0, z1: 850 });
    expect(lines(withDetail(f.model, sid, 'medium'), sid, id).length).toBeGreaterThan(1);
  });

  it(`${N}: z boku – profil židle (sedák a opěradlo) v hloubce 520`, () => {
    const { f, id, sid } = scene({ start: vec(-1000, 1500), end: vec(-1000, -1500) });
    const coarse = lines(withDetail(f.model, sid, 'coarse'), sid, id);
    expect(coarse).toHaveLength(1);
    expect(coarse[0]!.points).toHaveLength(6);
    const b = bounds(coarse);
    expect(b.u1 - b.u0).toBe(520);
    expect(b.z1).toBe(850);
  });

  it(`${N}: řez přes předmět – kreslí se pohledem, nic se neřeže`, () => {
    const { f, id, sid } = scene({ start: vec(-500, -200), end: vec(1500, -200) }, 'section');
    const ls = lines(withDetail(f.model, sid, 'coarse'), sid, id);
    expect(ls).toHaveLength(1);
    const fills = drawSection(f.model, sid).primitives.filter(
      (p) => p.source.elementId === id && p.kind !== 'line',
    );
    expect(fills).toHaveLength(0);
  });

  it(`${N}: předmět mimo délku čáry pohledu se nekreslí`, () => {
    const { f, id, sid } = scene({ start: vec(1000, -1000), end: vec(3000, -1000) });
    expect(lines(f.model, sid, id)).toHaveLength(0);
  });

  it(`${N}: předmět za stěnou (vnější pohled na fasádu) se nekreslí, před stěnou ano`, () => {
    const { f, id, sid } = scene({ start: vec(-1500, -1000), end: vec(1500, -1000) });
    expect(lines(f.model, sid, id).length).toBeGreaterThan(0);
    f.line(vec(-1500, -700), vec(1500, -700));
    expect(lines(f.model, sid, id)).toHaveLength(0);
  });

  it(`${N}: předmět mimo svislý rozsah pohledu se nekreslí`, () => {
    const { f, id, sid } = scene({ start: vec(-500, -1000), end: vec(1500, -1000) });
    const s = f.model.sections[sid]!;
    const m: Model = { ...f.model, sections: { [sid]: { ...s, range: { bottom: 2000, top: 5000 } } } };
    expect(lines(m, sid, id)).toHaveLength(0);
  });

  it(`${N}: předmět za pozorovatelem se nekreslí`, () => {
    // Rovina na y = 1000 a pohled k +y: židle (y −520 … 0) je za pozorovatelem.
    const { f, id, sid } = scene({ start: vec(-500, 1000), end: vec(1500, 1000) });
    expect(lines(f.model, sid, id)).toHaveLength(0);
  });
});
