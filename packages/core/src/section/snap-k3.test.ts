import { describe, expect, it } from 'vitest';
import { beamProject } from '../testing/beam-fixture.ts';
import { resolveSectionSnap, sectionSnapEdges } from './snap.ts';

function frame() {
  const f = beamProject();
  const [sec] = f.run('section.create', { start: { x: 0, y: 3000 }, end: { x: 8000, y: 3000 } });
  const inSec = (p: Record<string, unknown>) =>
    f.run('beam.inSection', { sectionId: sec, storeyId: f.storeyId, ...p })[0] as string;
  const post = inSec({ a: { u: 4000, z: 0 }, b: { u: 4000, z: 2400 }, role: 'post' });
  const brace = inSec({ a: { u: 3000, z: 1000 }, b: { u: 5000, z: 2000 }, role: 'brace' });
  const edges = () => sectionSnapEdges(f.ed.model, f.ed.model.sections[sec as string] as never);
  return { ...f, post, brace, edges };
}

describe('K3 / přichytávání v řezu: osy trámů a průsečíky', () => {
  it('K3 / přichycení na průsečík os: osa sloupku × osa pásku', () => {
    const f = frame();
    const r = resolveSectionSnap(f.edges(), { x: 4010, y: 1490 }, 30);
    expect(r.label).toBe('průsečík os');
    expect([Math.round(r.point.x), Math.round(r.point.y)]).toEqual([4000, 1500]);
  });

  it('K3 / konec osy trámu a bod na ose', () => {
    const f = frame();
    expect(resolveSectionSnap(f.edges(), { x: 5005, y: 1995 }, 20).label).toBe('konec osy');
    const on = resolveSectionSnap(f.edges(), { x: 4003, y: 700 }, 20);
    expect([on.label, on.point.x]).toEqual(['osa trámu', 4000]);
  });

  it('K3 / průsečík dvou hran různých prvků (hrana sloupku × hrana pásku)', () => {
    const f = frame();
    // Levý bok sloupku u = 3930 protne horní hranu pásku (osa + 60 / cos).
    const r = resolveSectionSnap(f.edges(), { x: 3930, y: 1530 }, 25);
    expect(r.label.startsWith('průsečík')).toBe(true);
    expect(Math.round(r.point.x)).toBe(3930);
  });
});
