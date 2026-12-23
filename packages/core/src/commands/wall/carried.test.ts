// Revize 2026-12-24 (RD-30): kopie stěny nese i přepisy vlastností, přetření, oplechování a vazbu na střechu –
// všemi cestami (kopie, zrcadlení, schránka, podlaží) – a originál propojené skupiny o ně nepřijde.
import { describe, expect, it } from 'vitest';
import { vec } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { leafMembers } from '../../group/members.ts';
import { checkIntegrity } from '../../integrity/index.ts';
import { fixture, type Fixture } from '../../testing/fixture.ts';
import type { Wall } from '../../wall/types.ts';
import { specOf } from './instantiate.ts';

function dressed() {
  const f = fixture();
  const w = f.line(vec(0, 0), vec(4000, 0));
  const paint = Object.keys(f.model.display.appearances ?? {})[0] as Id;
  f.run('wall.setCoping', { wallIds: [w], coping: {} });
  f.run('wall.setProperties', { wallIds: [w], properties: { loadBearing: true, fireRating: 'REI 60 DP1' } });
  f.run('surface.paint', { elementId: w, face: 'ref', appearanceId: paint });
  f.run('element.setGraphicOverride', { elementIds: [w], effect: { fillColor: '#aa0000' } });
  return { f, w };
}
const extras = (w: Wall) => ({
  properties: w.properties,
  surfaces: w.surfaces,
  coping: w.coping,
  graphicOverride: w.graphicOverride,
});
const wallsOf = (f: Fixture, ids: readonly string[]) =>
  ids.flatMap((id) => (f.model.elements[id]?.category === 'wall' ? [f.wall(id)] : []));

describe('revize 2026-12-24 RD-30: kopie stěny nese všechno, co má originál', () => {
  const WAYS: [string, (f: Fixture, w: Id) => readonly string[]][] = [
    [
      'wall.copy',
      (f, w) =>
        f.run('wall.copy', { wallIds: [w], transforms: [{ kind: 'translate', vector: vec(0, 5000) }] }),
    ],
    ['selection.copy', (f, w) => f.run('selection.copy', { wallIds: [w], vector: vec(0, 5000) })],
    [
      'zrcadlení',
      (f, w) =>
        f.run('selection.transform', {
          wallIds: [w],
          mirror: { a: vec(0, 3000), b: vec(1000, 3000) },
          copy: true,
        }),
    ],
    ['storey.duplicate', (f) => f.run('storey.duplicate', { storeyId: f.storeyId })],
    [
      'schránka',
      (f, w) =>
        f.run('wall.paste', {
          storeyId: f.storeyId,
          walls: [JSON.parse(JSON.stringify(specOf(f.wall(w), f.model)))],
          vector: vec(0, 5000),
        }),
    ],
  ];
  it.each(WAYS)('RD-30: %s', (_name, copy) => {
    const { f, w } = dressed();
    const [c] = wallsOf(f, copy(f, w));
    expect(extras(f.wall(w)).coping).toBeDefined();
    expect(extras(c as Wall)).toEqual(extras(f.wall(w)));
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it('RD-30: změna v kopii propojené skupiny nesebere originálu oplechování ani přetření', () => {
    const { f, w } = dressed();
    const was = extras(f.wall(w));
    const [g] = f.run('group.create', { memberIds: [w] });
    const [g2 = ''] = f.run('group.copy', { groupId: g, vector: vec(0, 6000) });
    const [w2 = ''] = leafMembers(f.model, g2);
    f.run('wall.moveEndpoint', { wallId: w2, end: 'end', point: vec(5000, 6000) });
    const [now = ''] = leafMembers(f.model, g as Id);
    expect(f.wall(now).path.end.x).toBe(5000);
    expect(extras(f.wall(now))).toEqual(was);
  });

  it('RD-30: schránka s neúplným oplechováním se odmítne, smazaný materiál se vynechá', () => {
    const { f, w } = dressed();
    const spec = JSON.parse(JSON.stringify(specOf(f.wall(w), f.model))) as Record<string, unknown>;
    const paste = (x: object) =>
      f.editor.execute('wall.paste', { storeyId: f.storeyId, walls: [x], vector: vec(0, 5000) });
    expect(paste({ ...spec, coping: { materialId: 'x' } }).ok).toBe(false);
    const r = paste({ ...spec, coping: { materialId: 'neni', outside: 50, inside: 50, slope: 3 } });
    expect(r.ok).toBe(true);
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it('RD-44: vložení stěny s nesmyslným přepisem vzhledu se odmítne', () => {
    const { f, w } = dressed();
    const spec = { ...specOf(f.wall(w)), graphicOverride: { barva: 5 } };
    const r = f.editor.execute('wall.paste', { storeyId: f.storeyId, walls: [spec], vector: vec(0, 2000) });
    expect(r).toMatchObject({ ok: false, error: { code: 'invalid-params' } });
  });
});
