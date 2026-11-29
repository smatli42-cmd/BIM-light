import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { leafMembers } from '../group/members.ts';
import { buildSample, findSample } from './index.ts';

const build = (key: string) => {
  const s = findSample(key);
  if (!s) throw new Error(`Chybí ukázka ${key}`);
  return buildSample(s, sequentialIds());
};

describe('pokyn uživatele 2026-11-26: ukázky skupin prvků', () => {
  it('skupiny: scéna – tři propojené plné vazby po 3 m se stejným počtem trámů', () => {
    const m = build('skupiny');
    const kout = Object.values(m.groups).filter((g) => m.groupTypes[g.typeId]?.name === 'Kout K1');
    expect(kout.map((g) => g.placement.rotationDeg)).toEqual([0, 90, 0]);
    expect(new Set(kout.map((g) => g.storeyId)).size).toBe(2);
    const groups = Object.values(m.groups).filter((g) => m.groupTypes[g.typeId]?.name === 'Plná vazba V1');
    expect(groups).toHaveLength(3);
    expect(new Set(groups.map((g) => g.typeId)).size).toBe(1);
    expect(groups.map((g) => g.placement.x - (groups[0]?.placement.x ?? 0))).toEqual([0, 3000, 6000]);
    const n = leafMembers(m, groups[0]?.id ?? '').length;
    expect(n).toBeGreaterThan(4);
    expect(groups.every((g) => leafMembers(m, g.id).length === n)).toBe(true);
  });

  it('skupiny-rozbor 13: pergola P1 (deska + trámy) – propojená otočená o 30°, samostatná zrcadlená', () => {
    const m = build('skupiny');
    const p = Object.values(m.groups).filter((g) => m.groupTypes[g.typeId]?.name === 'Pergola P1');
    expect(p.map((g) => g.placement.rotationDeg)).toEqual([0, 30]);
    const mirrored = Object.values(m.groups).filter((g) => m.groupTypes[g.typeId]?.name === 'Pergola P1-2');
    expect(mirrored.map((g) => g.placement.mirrored)).toEqual([true]);
    expect(leafMembers(m, mirrored[0]?.id ?? '')).toHaveLength(3);
  });

  it('skupiny: ukázkový dům má nárožní krokve jako skupinu (4 trámy)', () => {
    const m = build('dum');
    const names = Object.values(m.groupTypes).map((t) => t.name);
    expect(names).toEqual(['Nároží N1']);
    expect(Object.values(m.groups)[0]?.memberIds).toHaveLength(4);
  });
});
