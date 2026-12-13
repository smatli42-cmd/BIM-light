import { describe, expect, it } from 'vitest';
import { fixture } from '../../testing/fixture.ts';
import { sectionList } from '../../queries/sections.ts';

const line = (y: number) => ({ start: { x: 0, y }, end: { x: 5000, y } });

describe('pokyn uživatele 2026-12-13 (STAV-hladiny): řady označení řezů podle účelu', () => {
  it('stavební řez vytvořený po řezu nábytku dostane A, nábytek má vlastní řadu N1, N2', () => {
    const f = fixture();
    const [n1] = f.run('section.create', { ...line(0), purpose: 'furniture' });
    const [a] = f.run('section.create', line(1000));
    const [n2] = f.run('section.create', { ...line(2000), purpose: 'furniture' });
    const [b] = f.run('section.create', line(3000));
    const [z1] = f.run('section.create', { ...line(4000), purpose: 'fixtures' });
    const mark = (id: unknown) => f.model.sections[id as string]!.mark;
    expect([n1, a, n2, b, z1].map(mark)).toEqual(['N1', 'A', 'N2', 'B', 'Z1']);
    expect(f.model.sections[a as string]!.name).toBe('Řez A');
    expect(f.model.sections[n1 as string]!.name).toBe('Řez N1');
  });

  it('section.setMark přepíše označení, výchozí název jde s ním, vlastní název zůstane', () => {
    const f = fixture();
    const [a] = f.run('section.create', line(0));
    const [b] = f.run('section.create', { ...line(1000), name: 'Řez schodištěm' });
    f.run('section.setMark', { sectionId: a, mark: 'C' });
    f.run('section.setMark', { sectionId: b, mark: 'D' });
    expect(f.model.sections[a as string]).toMatchObject({ mark: 'C', name: 'Řez C' });
    expect(f.model.sections[b as string]).toMatchObject({ mark: 'D', name: 'Řez schodištěm' });
    // Totéž přes section.update {mark}.
    f.run('section.update', { sectionId: a, mark: 'E' });
    expect(f.model.sections[a as string]).toMatchObject({ mark: 'E', name: 'Řez E' });
    // Další nový řez dostane první volné písmeno.
    const [n] = f.run('section.create', line(2000));
    expect(f.model.sections[n as string]!.mark).toBe('A');
  });

  it('duplicitní označení v téže řadě je dovolené, section.list ho hlásí; jiná řada nevadí', () => {
    const f = fixture();
    const [a] = f.run('section.create', line(0));
    const [b] = f.run('section.create', line(1000));
    const [n] = f.run('section.create', { ...line(2000), purpose: 'furniture' });
    f.run('section.setMark', { sectionId: b, mark: 'A' });
    f.run('section.setMark', { sectionId: n, mark: 'A' });
    const list = sectionList.run(f.model, {}) as { id: string; duplicateMark: boolean }[];
    const dup = Object.fromEntries(list.map((s) => [s.id, s.duplicateMark]));
    expect([dup[a as string], dup[b as string], dup[n as string]]).toEqual([true, true, false]);
  });

  it('změna účelu dá další volné označení nové řady', () => {
    const f = fixture();
    f.run('section.create', line(0));
    const [b] = f.run('section.create', line(1000));
    f.run('section.setPurpose', { sectionIds: [b], purpose: 'furniture' });
    expect(f.model.sections[b as string]).toMatchObject({ mark: 'N1', name: 'Řez N1' });
    f.run('section.setPurpose', { sectionIds: [b], purpose: 'building' });
    expect(f.model.sections[b as string]).toMatchObject({ mark: 'B', name: 'Řez B' });
  });
});
