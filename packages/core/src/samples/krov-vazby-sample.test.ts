import { describe, expect, it } from 'vitest';
import type { Beam } from '../beam/types.ts';
import { sequentialIds } from '../ids/index.ts';
import { frameTrusses } from '../roof-frame/truss-list.ts';
import { buildSample, findSample } from './index.ts';

const P = 'rozhodnutí 11 / krov S4c';

function build(key: string) {
  const s = findSample(key);
  if (!s) throw new Error(`Chybí ukázka ${key}`);
  const m = buildSample(s, sequentialIds());
  const beams = Object.values(m.elements).filter((e): e is Beam => e.category === 'beam');
  return { m, beams };
}

describe(`${P}: scény krov-vazby a krov-lezata`, () => {
  it(`${P} / krov-vazby: stávající krov, první vazba na zaměřené poloze 2400, vše zamčené, řez vazbou`, () => {
    const { m, beams } = build('krov-vazby');
    const f = Object.values(m.roofFrames)[0];
    if (!f) throw new Error('Chybí krov');
    expect(f.settings.status).toBe('existing');
    expect(beams.every((b) => b.status === 'existing' && b.generator?.locked)).toBe(true);
    expect(frameTrusses(m, f)[0]?.along).toBe(2400);
    expect(Object.values(m.sections).some((x) => x.name === 'Řez V1 – plná vazba')).toBe(true);
  });

  it(`${P} / krov-lezata: šikmé sloupky, rozpěry a pásky v každé vazbě`, () => {
    const { beams } = build('krov-lezata');
    const posts = beams.filter((b) => b.role === 'post');
    expect(posts.length).toBeGreaterThanOrEqual(4);
    expect(posts.every((p) => Math.hypot(p.end.x - p.start.x, p.end.y - p.start.y) > 300)).toBe(true);
    expect(beams.filter((b) => b.role === 'brace')).toHaveLength(posts.length);
  });
});
