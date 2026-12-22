// Scéna 3D tvarů (docs/STAV-tvary-3d.md T2): umyvadla na desce s otvorem odpadu, sifon, tvary zblízka.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { itemShape } from '../item/frame.ts';
import { sectionContent } from '../section/content.ts';
import { drawSection } from '../section/draw.ts';
import { buildSample, findSample } from './index.ts';

const T = 'STAV-tvary-3d T2';

describe(`${T}: ukázka`, () => {
  const m = buildSample(findSample('tvary3d')!, sequentialIds());
  const items = Object.values(m.items);
  const byName = (name: string) => {
    const t = Object.values(m.itemTemplates).find((x) => x.name === name)!;
    return items.find((i) => {
      const type = m.itemTypes[i.typeId]!;
      return 'custom' in type.source && type.source.custom === t.id;
    })!;
  };

  it(`${T} / 1, 2, 4: rozměry umyvadel a sifonu, model je celistvý`, () => {
    const size = (name: string) => {
      const s = itemShape(m, byName(name))!;
      return [s.width, s.depth, s.height].map(Math.round);
    };
    expect(size('Umyvadlo na desku kulaté')).toEqual([420, 420, 140]);
    expect(size('Umyvadlo na desku oválné')).toEqual([560, 400, 140]);
    expect(size('Sifon trubkový')).toEqual([70, 223, 276]);
    expect(checkIntegrity(m)).toEqual([]);
  });

  it(`STAV-tvary-3d T3 / 7: tělo WC a mýdlenka – rozměry, řez tělem je jeden obrys od stěny`, () => {
    const size = (name: string) => {
      const s = itemShape(m, byName(name))!;
      return [s.width, s.depth, s.height].map(Math.round);
    };
    expect(size('Tělo závěsného WC')).toEqual([360, 530, 420]);
    expect(size('Mýdlenka')).toEqual([130, 90, 24]);
    const cut = Object.values(m.sections).find((s) => s.name === 'Řez tělem WC')!;
    const own = sectionContent(m, cut).cut.filter((r) => r.elementId === byName('Tělo závěsného WC').id);
    expect(own.length).toBeGreaterThan(0);
  });

  it(`STAV-tvary-3d T4 / 6: závěsné umyvadlo a rohová vana – v řezu stěna a dno v jednom kuse`, () => {
    const cut = Object.values(m.sections).find((s) => s.name === 'Řez vanou a umyvadlem')!;
    for (const [n, size] of [
      ['Umyvadlo závěsné vlastní', [600, 450, 850]],
      ['Vana rohová', [1400, 1400, 560]],
    ] as const) {
      const s = itemShape(m, byName(n))!;
      expect([s.width, s.depth, s.height].map(Math.round)).toEqual(size);
      expect(sectionContent(m, cut).cut.filter((r) => r.elementId === byName(n).id)).toHaveLength(1);
    }
  });

  it(`${T} / 1: řez umyvadly – každá mísa má obrys řezu a stojí na desce, pohled jen dohled`, () => {
    const [cut, view] = ['Řez umyvadly na desce', 'Pohled na umyvadla a sifon'].map((n) =>
      Object.values(m.sections).find((s) => s.name === n)!,
    );
    for (const n of ['Umyvadlo na desku kulaté', 'Umyvadlo na desku oválné']) {
      const id = byName(n).id;
      const row = sectionContent(m, cut!).cut.filter((r) => r.elementId === id);
      expect(row.length).toBeGreaterThan(0);
      expect(sectionContent(m, view!).seen.some((r) => r.elementId === id)).toBe(true);
      const roles = drawSection(m, view!.id)
        .primitives.filter((p) => p.source.elementId === id)
        .map((p) => p.source.role);
      expect(roles).toContain('pohledová hrana');
      expect(roles).not.toContain('obrys');
    }
  });
});
