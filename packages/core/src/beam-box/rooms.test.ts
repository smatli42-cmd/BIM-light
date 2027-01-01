// Kaslík na trám v místnostech, výkazu a kontrole (navrh-rovny-podhled.md, příklad 7 a Na co program upozorní).
import { describe, expect, it } from 'vitest';
import { roomHeights } from '../ceiling/zones.ts';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { flatShape, loweredShapes } from '../covering/flat-shape.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { modelCheck } from '../queries/check.ts';
import { ceilingQuantitiesQuery } from '../queries/ceiling-quantities.ts';
import { roomGeometry } from '../room/geometry.ts';
import { buildSample } from '../samples/index.ts';
import { BEAM_BOX_SCENE } from '../samples/scenes-kaslik.ts';
import { CEILINGS_SOURCE } from '../schedule/source-ceilings.ts';
import type { ScheduleDef } from '../schedule/types.ts';
import { solvedBoxes } from './solve.ts';

const P = 'navrh-rovny-podhled';
const scene = () => {
  const newId = sequentialIds();
  const e = new Editor(buildSample(BEAM_BOX_SCENE, newId), { registry: createCoreRegistry(), newId });
  const run = (name: string, params: unknown) => {
    const r = e.execute(name, params);
    if (!r.ok) throw new Error(`${name}: ${JSON.stringify(r)}`);
    return r;
  };
  const room = (name: string) => Object.values(e.model.rooms).find((r) => r.name === name)!;
  const drop = () => run('beamBox.delete', { beamBoxIds: Object.keys(e.model.beamBoxes) });
  return { e, run, room, drop };
};
const boxRows = (m: Model) =>
  (
    ceilingQuantitiesQuery.run(m, {}) as { kind: string; text: string; length: number; area: number }[]
  ).filter((r) => r.kind === 'box');
const issues = (m: Model) => modelCheck.run(m, {}).filter((i) => i.kind === 'beamBox');

describe(`${P} 7 / kaslík v místnosti`, () => {
  it('plocha místnosti se nemění, světlá výška pod kaslíkem je 2 825', () => {
    const { e, room, drop } = scene();
    const area = roomGeometry(e.model, room('Ložnice')).area;
    const box = roomHeights(e.model, room('Ložnice')).zones.find((z) => z.boxId);
    expect(box?.height).toBeCloseTo(2825, 0);
    expect(roomHeights(e.model, room('Pokoj')).clear).toBeCloseTo(2825, 0);
    const volume = roomGeometry(e.model, room('Ložnice')).volume;
    drop();
    expect(roomGeometry(e.model, room('Ložnice')).area).toBeCloseTo(area, 6);
    expect(roomGeometry(e.model, room('Ložnice')).volume).toBeGreaterThan(volume);
    expect(roomHeights(e.model, room('Ložnice')).zones.some((z) => z.boxId)).toBe(false);
  });

  it('zkouska-podkrovi 31. 12. 2026 / objem místnosti 4: kaslík pod rovným stropem ubere přesně svůj objem', () => {
    const { e, run, room } = scene();
    const volume = () => roomGeometry(e.model, room('Ložnice')).volume / 1e9;
    const [a, b] = solvedBoxes(e.model);
    run('beamBox.delete', { beamBoxIds: [a!.box.id] });
    const withB = volume();
    const xs = roomGeometry(e.model, room('Ložnice')).outline.map((p) => p.x);
    run('beamBox.delete', { beamBoxIds: [b!.box.id] });
    // Šířka 308, výška od stropu 3 000 ke dnu, délka mezi líci stěn.
    const length = Math.max(...xs) - Math.min(...xs);
    expect(volume() - withB).toBeCloseTo((0.308 * length * (3000 - b!.bottom)) / 1e6, 4);
  });

  it('dno kaslíku je vlastní plocha stropu, zbytek stropu zůstává v původní výšce', () => {
    const { e, room } = scene();
    const own = loweredShapes(e.model, room('Ložnice')).filter((s) => s.key.startsWith('kaslik/'));
    expect(own).toHaveLength(2);
    for (const s of own) expect(s.shape.z).toBeLessThan(2830);
    const main = flatShape(e.model, room('Ložnice'), 'ceiling');
    expect(main?.z).toBeGreaterThan(2830);
  });

  it('výkaz: vlastní řádek s délkou a plochou čel a dna; po místnostech se kaslík rozdělí', () => {
    const { e } = scene();
    const rows = boxRows(e.model);
    expect(rows.map((r) => r.text)).toEqual([
      expect.stringContaining('Kaslík na trám'),
      'Kaslík na trám, šířka 308',
    ]);
    // Trám 260 + mezery 2 × 10 + obložení 2 × 14.
    const [, b] = solvedBoxes(e.model);
    const len = b!.spans.reduce((a, p) => a + p.s1 - p.s0, 0) / 1000;
    expect(rows[1]!.length).toBeCloseTo(len, 2);
    // Dvě čela 174 a dno 308.
    expect(rows[1]!.area).toBeCloseTo(len * (0.308 + 2 * ((3000 - b!.bottom) / 1000)), 1);
    const def = {
      ...{ id: 'x', name: 'x', source: 'ceilings', fields: ['room', 'text', 'area', 'length'], groupBy: [] },
      ...{ sortBy: [], minOpeningArea: 2, filter: { storeyIds: [], statuses: [], variants: 'main' } },
    } as unknown as ScheduleDef;
    const byRoom = CEILINGS_SOURCE.rows(e.model, def).filter((r) => String(r.text).startsWith('Kaslík na'));
    const long = byRoom.filter((r) => r.text === rows[0]!.text);
    expect(long).toHaveLength(2);
    expect(long.reduce((a, r) => a + Number(r.length), 0)).toBeCloseTo(rows[0]!.length, 2);
  });
});

describe(`${P} / na co program upozorní`, () => {
  it('ukázka je bez upozornění; krokev do kaslíku nebo pod rovný podhled se ohlásí i s mírou', () => {
    const { e, run } = scene();
    expect(issues(e.model)).toEqual([]);
    const storeyId = Object.keys(e.model.storeys)[0];
    const [typeId = ''] = run('beamType.create', { name: 'Krokev', width: 80, height: 160 }).created;
    // Krokev napříč kaslíkem B, spodní líc 30 mm pod horním lícem sádrokartonu a fólie na dně kaslíku.
    const box = solvedBoxes(e.model)[1]!;
    const z = box.bottom + box.thickness - 30;
    run('beam.create', {
      ...{ storeyId, role: 'rafter', typeId, vAlign: 'bottom' },
      ...{ start: { x: 7000, y: 3000, z }, end: { x: 7000, y: 5000, z } },
    });
    const [issue] = issues(e.model);
    expect(issue?.message).toBe('Krokev 80/160 zasahuje do kaslíku o 30 mm, program ji neřeže');
    expect(issue?.wallIds).toHaveLength(2);
    expect(solvedBoxes(e.model)[1]!.bottom).toBe(box.bottom);
  });
});
