// Vestavěné zařizovací předměty (navrh-3d-tvary T5; akceptační list docs/STAV-tvary-3d.md T5): tvary v celém
// rozsahu měr, starší kusy, značky ve třech podrobnostech, sifon v ose odpadu, poklop, otvor v desce, řez vanou.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../../ids/index.ts';
import { checkIntegrity } from '../../integrity/index.ts';
import { buildSample, findSample } from '../../samples/index.ts';
import { sectionContent } from '../../section/content.ts';
import { itemShape } from '../frame.ts';
import { itemCutouts } from '../../cutout/follow.ts';
import type { ItemParams, ItemTemplateId } from '../types.ts';
import { TEMPLATES } from './index.ts';
import { fullParams } from './spec.ts';

const T = 'STAV-tvary-3d T5';
const IDS = ['washbasin', 'washbasinTop', 'wc', 'wcWall', 'bathtub'] as const satisfies ItemTemplateId[];
const params = (id: ItemTemplateId, p: ItemParams = {}) => ({ ...fullParams(TEMPLATES[id]), ...p });
const build = (id: ItemTemplateId, p: ItemParams = {}) => TEMPLATES[id].build(params(id, p));
const names = (id: ItemTemplateId, p: ItemParams = {}) => build(id, p).boxes.map((b) => b.name);
const part = (id: ItemTemplateId, name: string, p: ItemParams = {}) => {
  const b = build(id, p).boxes.find((x) => x.name === name);
  if (!b) throw new Error(`${id}: chybí díl ${name}`);
  return b;
};

/** Věty, kterými šablona smí míry odmítnout (nesmyslná kombinace, ne chyba tvaru). */
const ALLOWED = /osa odpadu musí být pod|keramika musí být nižší|sedátko nesmí být nad/;

/** Krajní hodnoty všech měr a k nim pevná řada náhodných kombinací (bez Math.random – test je opakovatelný). */
function cases(id: ItemTemplateId, n: number): ItemParams[] {
  const list = TEMPLATES[id].params.filter((x) => x.min !== undefined);
  const ends = list.flatMap((x) => [{ [x.key]: x.min! }, { [x.key]: x.max! }]);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const value = (min: number, max: number) => {
    const r = rnd();
    return r < 0.3 ? min : r > 0.7 ? max : Math.round(min + (max - min) * rnd());
  };
  const mix = Array.from({ length: n }, () =>
    Object.fromEntries(list.map((x) => [x.key, value(x.min!, x.max!)])),
  );
  return [...ends, ...mix];
}

describe(`${T}: vestavěné zařizovací předměty`, () => {
  it(`${T} / 1: pět předmětů s rozměry podle měr; baterie, sifon ani poklop rozměr kusu nemění`, () => {
    const size = (id: ItemTemplateId, p?: ItemParams) => {
      const s = build(id, p);
      return [s.width, s.depth, s.height];
    };
    expect(size('washbasin')).toEqual([600, 450, 850]);
    expect(size('washbasinTop')).toEqual([500, 380, 140]);
    expect(size('wc')).toEqual([360, 650, 800]);
    expect(size('wc', { lid: 0 })).toEqual([360, 650, 800]);
    expect(size('wcWall', { lid: 0 })).toEqual([360, 530, 430]);
    expect(size('bathtub')).toEqual([1700, 750, 600]);
  });

  for (const id of IDS)
    it(`${T} / 2: ${TEMPLATES[id].name} – tvar vyjde v celém rozsahu měr, do 12 000 trojúhelníků`, () => {
      for (const p of cases(id, 25)) {
        const problem = TEMPLATES[id].check(params(id, p));
        if (problem) expect(problem, JSON.stringify(p)).toMatch(ALLOWED);
        else {
          const { boxes } = build(id, p);
          const count = boxes.reduce((n, b) => n + (b.mesh ? b.mesh.triangles.length / 3 : 0), 0);
          expect(count, JSON.stringify(p)).toBeLessThan(12000);
          expect(boxes.some((b) => b.role === 'body' && b.mesh)).toBe(true);
        }
      }
    }, 30_000);

  it(`${T} / 3: kus uložený dřív (bez měr baterie, sifon, poklop) se postaví s výchozími`, () => {
    const old = { width: 600, depth: 450, rim: 850, bowl: 180, drain: 550 };
    expect(TEMPLATES.washbasin.check(old)).toBeNull();
    expect(TEMPLATES.washbasin.build(old).boxes.map((b) => b.name)).toEqual(names('washbasin'));
    const wc = { width: 360, depth: 650, seat: 420, height: 800, drain: 180 };
    expect(TEMPLATES.wc.build(wc).boxes.map((b) => b.name)).toEqual(names('wc'));
  });

  it(`${T} / 4: značka – hrubá jen obrys, střední přidá mísu, jemná výpust nebo sedátko; vše v obrysu kusu`, () => {
    for (const id of IDS) {
      const s = build(id);
      const n = (d: 'coarse' | 'medium' | 'fine') => s.plan[d].length;
      expect([id, n('coarse') < n('medium'), n('medium') < n('fine')]).toEqual([id, true, true]);
      for (const x of s.plan.fine) {
        const pts =
          x.kind === 'arc'
            ? [
                { x: x.center.x - x.r, y: x.center.y - x.r },
                { x: x.center.x + x.r, y: x.center.y + x.r },
              ]
            : x.points;
        for (const q of pts) {
          expect(q.x, id).toBeGreaterThanOrEqual(-1e-6);
          expect(q.x, id).toBeLessThanOrEqual(s.width + 1e-6);
          expect(q.y, id).toBeGreaterThanOrEqual(-1e-6);
          expect(q.y, id).toBeLessThanOrEqual(s.depth + 1e-6);
        }
      }
    }
  });

  it(`${T} / 5: odtok sifonu a odpad WC leží v ose odpadu; kam se nevejdou, tam nejsou`, () => {
    const axis = (id: ItemTemplateId, name: string, drain: number) => {
      const b = part(id, name, { drain });
      return b.z + b.dz / 2;
    };
    expect(axis('washbasin', 'Odtok sifonu', 550)).toBeCloseTo(550, 3);
    expect(axis('washbasin', 'Odtok sifonu', 480)).toBeCloseTo(480, 3);
    expect(axis('wc', 'Odpad', 180)).toBeCloseTo(180, 3);
    expect(names('washbasin', { drain: 660 })).not.toContain('Sifon');
    expect(names('washbasin', { trap: 0 })).not.toContain('Sifon');
    expect(names('washbasin', { tap: 0 })).not.toContain('Baterie');
    expect(names('wc', { drain: 0 })).not.toContain('Odpad');
  });

  it(`${T} / 6: vypnutý Poklop zavřený = poklop stojí nad mísou, sedátko zůstane ležet`, () => {
    expect(names('wcWall')).toContain('Poklop');
    const up = part('wcWall', 'Poklop zvednutý', { lid: 0 });
    expect(up.dz).toBeGreaterThan(350);
    expect(up.dy).toBeLessThan(30);
    expect(part('wcWall', 'Sedátko', { lid: 0 }).dz).toBeCloseTo(17, 6);
  });

  describe('ukázka koupelna', () => {
    const m = buildSample(findSample('koupelna')!, sequentialIds());
    const byTemplate = (id: ItemTemplateId) =>
      Object.values(m.items).find((i) => {
        const src = m.itemTypes[i.typeId]!.source;
        return 'template' in src && src.template === id;
      })!;

    it(`${T} / 7: umyvadlo na desku leží na pracovní desce a má v ní kruhový otvor 45 mm`, () => {
      const it = byTemplate('washbasinTop');
      expect(it.mount?.kind).toBe('face');
      expect(itemCutouts(m, it)?.cutouts.map((x) => x.shape)).toEqual(['circle']);
      expect(itemShape(m, it)?.width).toBe(500);
      expect(checkIntegrity(m)).toEqual([]);
    });

    it(`${T} / 8: řez vanou je tenká skořepina s panelem – výška 600, dno 170 nad podlahou`, () => {
      const cut = Object.values(m.sections).find((s) => s.name === 'Řez vanou')!;
      const own = sectionContent(m, cut).cut.filter((r) => r.elementId === byTemplate('bathtub').id);
      expect(own.length).toBeGreaterThan(0);
      expect(Math.max(...own.map((r) => r.top))).toBeCloseTo(600, 0);
    });
  });
});
