// Scéna spotřebiče (STAV-nabytek-spotrebice S1–S3 akceptační list S3 4): trouba a myčka v přihrádkách bez
// hlášky niky, myčka s integrovaným čelem, varná deska s výřezem v desce, digestoř, výkaz Spotřebiče.
import { describe, expect, it } from 'vitest';
import { allApplianceFacts } from '../appliance/facts.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from './index.ts';

describe('STAV-nabytek-spotrebice S3 4: scéna spotřebiče', () => {
  it('STAV-nabytek-spotrebice S3 4: trouba, myčka, varná deska s výřezem a digestoř; niky sedí', () => {
    const m = buildSample(findSample('spotrebice')!, sequentialIds());
    const facts = allApplianceFacts(m);
    expect(facts.map((f) => f.template).sort()).toEqual(['dishwasher', 'hob', 'hood', 'oven']);
    expect(facts.filter((f) => f.cabinet).length).toBe(2);
    expect(facts.every((f) => f.nicheMessage === null)).toBe(true);
    const [w] = Object.values(m.worktops);
    const hob = facts.find((f) => f.template === 'hob')!;
    expect(w!.cutouts?.map((c) => c.source)).toEqual([hob.id]);
    const dish = Object.values(m.cabinets).find((c) => c.boards.some((b) => b.name === 'čelo spotřebiče'));
    expect(dish).toBeDefined();
    expect(Object.values(m.schedules).map((s) => s.source)).toContain('appliances');
  });
});
