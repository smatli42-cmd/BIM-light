// Revize 2026-12-30: vlastnosti mostu k AI na příkazech jedné ukázky – nanečisto = ostrý běh, dávka se vrátí celá,
// vadný vstup dostane českou chybu a projekt se nezmění.
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { vec } from '../geometry/index.ts';
import { AiSession } from './session.ts';

const must = <T>(v: T | undefined): T => {
  if (v === undefined) throw new Error('v ukázce chybí');
  return v;
};
const model = buildSample(must(findSample('kopie-mezi-projekty')), sequentialIds());
const registry = createCoreRegistry();
const session = () => new AiSession(model, { registry, newId: sequentialIds(777) });
const storeyId = must(Object.keys(model.storeys)[0]);
const typeId = must(Object.keys(model.wallTypes)[0]);
const room = must(Object.values(model.rooms)[0]);
const path = { kind: 'line', start: vec(30_000, 0), end: vec(34_000, 0) };
const WRITES = [
  { name: 'wall.create', args: { storeyId, typeId, path } },
  { name: 'room.update', args: { roomId: room.id, name: 'Dílna' } },
  { name: 'storey.update', args: { storeyId, height: 3100 } },
  { name: 'wall.create', args: { storeyId, typeId: 'NEEXISTUJE', path } },
];

describe('revize 2026-12-30 / most k AI', () => {
  it.each(WRITES)('základ 6: $name nanečisto nic nezmění a hlásí totéž co ostrý běh', (w) => {
    const [dry, real] = [session(), session()];
    const d = dry.call('command.run', { ...w, dryRun: true });
    expect(dry.model).toBe(model);
    const { dryRun: _dry, ...data } = (d.data ?? {}) as Record<string, unknown>;
    const r = real.call('command.run', w);
    expect({ ok: d.ok, data, error: d.error }).toEqual({ ok: r.ok, data: r.data ?? {}, error: r.error });
  });

  it('základ 6: zahozená dávka vrátí projekt beze zbytku', () => {
    const s = session();
    s.call('ai.batch', { action: 'begin', label: 'zkouška' });
    for (const w of WRITES) s.call('command.run', w);
    expect(s.model).not.toBe(model);
    expect(s.call('ai.batch', { action: 'rollback' }).ok).toBe(true);
    expect(s.model).toEqual(model);
  });

  it('základ 15: prázdné id se odmítne, dřív prošlo a místnost ukazovala na neexistující kategorii', () => {
    const s = session();
    const r = s.call('command.run', { name: 'room.update', args: { roomId: room.id, categoryId: '' } });
    expect(r.error?.message).toContain('nesmí být prázdné');
    expect(checkIntegrity(s.model, { errorsOnly: true })).toEqual([]);
  });

  it('základ 15: definice šablony ve vadném tvaru vrátí českou chybu, ne pád nástroje', () => {
    const s = session();
    const definition = { name: 'Police', category: 'other', parts: [null] };
    const args = { name: 'itemTemplate.create', args: { definition } };
    expect(s.call('command.run', args).error).toMatchObject({
      code: 'exception',
      message: expect.stringContaining('model se nezměnil'),
    });
    expect(s.model).toBe(model);
  });
});
