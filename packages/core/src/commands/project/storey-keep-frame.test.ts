// Krov při opravě úrovně podlaží beze změny stavby (revize 2026-12-29: vložená chyba tu prošla).
import { expect, it } from 'vitest';
import type { Beam } from '../../beam/types.ts';
import { sequentialIds } from '../../ids/index.ts';
import { buildSample, findSample } from '../../samples/index.ts';
import { createCoreRegistry } from '../all.ts';
import { Editor } from '../editor.ts';

const P = 'základ 12 / oprava úrovně podlaží';

/** Ukázka krovu a podlaží, na kterém stojí. */
function frame(key: string) {
  const sample = findSample(key);
  if (!sample) throw new Error(`ukázka ${key} chybí`);
  const newId = sequentialIds();
  const ed = new Editor(buildSample(sample, newId), { registry: createCoreRegistry(), newId });
  const run = (name: string, params: unknown) => {
    const r = ed.execute(name, params);
    if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
    return r.created;
  };
  const beams = () => Object.values(ed.model.elements).filter((e): e is Beam => e.category === 'beam');
  const storeyId = beams()[0]?.storeyId ?? '';
  const level = () => ed.model.storeys[storeyId]?.elevation ?? NaN;
  const raise = (by: number) =>
    run('storey.update', { storeyId, elevation: level() + by, keepElements: true });
  return { run, beams, level, raise };
}

it(`${P}: zamknou se jen trámy, které by generátor postavil jinak; krokve zůstanou generátoru`, () => {
  const t = frame('krov-kusovnik');
  const locked = (role: string) =>
    t.beams().flatMap((b) => (b.role === role && b.generator ? [!!b.generator.locked] : []));
  expect(locked('post')).not.toContain(true);
  t.raise(-700);
  expect(locked('rafter').length).toBeGreaterThan(0);
  expect(locked('rafter')).not.toContain(true);
  // Sloupky stojí na podlaze: na nové úrovni by je generátor postavil níž.
  expect(locked('post')).toContain(true);
});

it(`${P}: ručně přidaná kleština drží skutečnou výšku`, () => {
  const t = frame('krov-kusovnik');
  const [a, b] = pairOf(t.beams());
  const z = (a.start.z + a.end.z) / 2;
  const [id = ''] = t.run('beam.collarPair', { rafterIds: [a.id, b.id], z });
  const collar = () => t.beams().find((x) => x.id === id);
  const real = () => [collar()?.start.z ?? NaN, collar()?.end.z ?? NaN].map((v) => Math.round(v + t.level()));
  const before = real();
  t.raise(-700);
  expect(real()).toEqual(before);
  const place = collar()?.place;
  expect(place?.kind === 'collar' && Math.round(place.z - z)).toBe(700);
});

/** Dvě protilehlé krokve jedné vazby. */
function pairOf(beams: readonly Beam[]): [Beam, Beam] {
  const rafters = beams.filter((b) => b.role === 'rafter');
  for (const a of rafters)
    for (const b of rafters) {
      const meet = Math.hypot(a.end.x - b.end.x, a.end.y - b.end.y) < 300 && a.id !== b.id;
      if (meet && Math.hypot(a.start.x - b.start.x, a.start.y - b.start.y) > 3000) return [a, b];
    }
  throw new Error('protilehlé krokve nejsou');
}
