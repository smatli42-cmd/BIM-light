import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { computeSchedule } from '../schedule/compute.ts';
import { buildSample, findSample } from './index.ts';

const P = 'rozhodnutí 11 / krov S4d';

describe(`${P}: scéna krov-kusovnik a dům`, () => {
  it(`${P} / krov-kusovnik: Půdorys krovu, Příčná vazba s kótami, Kusovník krovu po pozicích`, () => {
    const s = findSample('krov-kusovnik');
    if (!s) throw new Error('Chybí ukázka krov-kusovnik');
    const m = buildSample(s, sequentialIds());
    expect(Object.values(m.views).some((v) => v.name === 'Půdorys krovu')).toBe(true);
    const sec = Object.values(m.sections).find((x) => x.name === 'Příčná vazba');
    expect(sec).toBeDefined();
    expect(Object.values(m.sectionDims).filter((d) => d.sectionId === sec?.id).length).toBeGreaterThan(0);
    const def = m.schedules['schedule-beam-cut-list'];
    if (!def) throw new Error('Chybí Kusovník krovu');
    const items = computeSchedule(m, def).rows.filter((r) => r.kind === 'item');
    expect(items.map((r) => r.cells['position'])).toEqual(items.map((_, i) => i + 1));
  });

  it(`${P} / dum: ukázkový dům má výkresy krovu`, () => {
    const s = findSample('dum');
    if (!s) throw new Error('Chybí ukázka dum');
    const m = buildSample(s, sequentialIds());
    expect(Object.values(m.sections).some((x) => x.name === 'Příčná vazba')).toBe(true);
  });
});
