// Obecný přístup AI k registru (rozšíření K0 2026-12-09, základy 6 a 15): command.find hledá v registru,
// command.run spouští libovolný příkaz nebo dotaz stejnou cestou jako nástroje sady (schéma, diff, dryRun, Zpět).
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { validate } from '../commands/schema.ts';
import { sequentialIds } from '../ids/index.ts';
import { createEmptyProject } from '../model/create.ts';
import { ELEMENT_KINDS } from '../rules/index.ts';
import { allWalls } from '../wall/queries.ts';
import { COMMAND_TOOLS, findCommands, similarNames } from './command-tools.ts';
import { LIVE_PAGE_TOOLS } from './live-tools.ts';
import { AiSession, aiTools } from './session.ts';

const P = 'STAV-ai / Rozhodl Code (command.run)';

function session(prefix = '') {
  const newId = sequentialIds();
  const s = new AiSession(createEmptyProject(newId, 'Dům'), { newId, stepPrefix: prefix });
  const info = s.call('command.run', { name: 'project.info' }).data as {
    storeys: { id: string }[];
    wallTypes: { id: string }[];
  };
  const storeyId = info.storeys[0]?.id ?? '';
  const typeId = info.wallTypes[0]?.id ?? '';
  return { s, storeyId, typeId };
}

const wallArgs = (storeyId: string, typeId: string) => ({
  storeyId,
  typeId,
  points: [
    { x: 0, y: 0 },
    { x: 5000, y: 0 },
  ],
});

describe(`${P}: command.find`, () => {
  const registry = createCoreRegistry();

  it(`${P}: nástroje mají příklady, které projdou schématem; jsou v sadě i ve stránce`, () => {
    for (const t of COMMAND_TOOLS) {
      expect(t.examples?.length ?? 0, t.name).toBeGreaterThanOrEqual(2);
      for (const ex of t.examples ?? []) expect(validate(t.inputSchema, ex), t.name).toEqual([]);
      expect(LIVE_PAGE_TOOLS.has(t.name), t.name).toBe(true);
      expect(aiTools().map((x) => x.name)).toContain(t.name);
    }
    // Okno AI v aplikaci (K6, sessionTools: []) je nedostane.
    const k6 = new AiSession(createEmptyProject(sequentialIds(), 'X'), { sessionTools: [] });
    expect(k6.tools().some((t) => t.name.startsWith('command.'))).toBe(false);
  });

  it(`${P}: bez dotazu přehled oblastí s počty (wall, slab, storey, room)`, () => {
    const r = findCommands(registry, {}) as { total: number; areas: { area: string; commands: number }[] };
    expect(r.total).toBe(registry.toolDescriptions().length);
    const areas = r.areas.map((a) => a.area);
    expect(areas).toEqual(expect.arrayContaining(['wall', 'slab', 'storey', 'room', 'opening', 'stair']));
    expect(r.areas.find((a) => a.area === 'wall')?.commands).toBeGreaterThan(10);
  });

  it(`${P}: „pult recepce“ najde jako první příkazy nábytku, ne střechu`, () => {
    const r = findCommands(registry, { query: 'pult recepce' }) as { results: { name: string }[] };
    const top = r.results.slice(0, 4).map((x) => x.name);
    expect(top.every((n) => n.startsWith('cabinet.') || n.startsWith('worktop.'))).toBe(true);
  });

  it(`mezery recepce 3, bod 5: „recepční pult“ najde horní desku pultu cabinet.addLedge`, () => {
    for (const query of ['recepční pult', 'horní deska pultu']) {
      const r = findCommands(registry, { query }) as { results: { name: string }[] };
      expect(
        r.results.slice(0, 3).map((x) => x.name),
        query,
      ).toContain('cabinet.addLedge');
    }
  });

  it(`${P}: česky „posun stěny“ najde wall.move; přesné jméno vrátí úplné schéma`, () => {
    const r = findCommands(registry, { query: 'posun stěny' }) as { results: { name: string }[] };
    expect(r.results.slice(0, 5).map((x) => x.name)).toContain('wall.move');
    const exact = findCommands(registry, { query: 'wall.move' }) as {
      results: { inputSchema: unknown; examples?: unknown }[];
    };
    expect(exact.results).toHaveLength(1);
    expect(exact.results[0]?.inputSchema).toMatchObject({ required: ['wallIds', 'vector'] });
    const slab = findCommands(registry, { area: 'slab', limit: 3 }) as {
      results: { name: string; input: unknown }[];
      more: number;
    };
    expect(slab.results).toHaveLength(3);
    expect(slab.results.every((x) => x.name.startsWith('slab.'))).toBe(true);
    expect(slab.more).toBeGreaterThan(0);
    // Zkrácené schéma: povinné parametry s hvězdičkou ve vnořeném objektu, řádek na parametr.
    const move = findCommands(registry, { query: 'posun stěny' }) as {
      results: { name: string; input: { params: Record<string, string> } }[];
    };
    const vector = move.results.find((x) => x.name === 'wall.move')?.input.params['vector'];
    expect(vector).toMatch(/^object \{x\*, y\*\}/);
  });

  it(`${P}: podobná jména k překlepu`, () => {
    expect(similarNames(registry, 'wall.mov')).toContain('wall.move');
  });
});

describe(`${P}: command.run`, () => {
  it(`${P}: dotaz i zápis registru; zápis vrací diff a nálezy, dryRun model nezmění`, () => {
    const { s, storeyId, typeId } = session();
    const dry = s.call('command.run', { name: 'wall.chain', args: wallArgs(storeyId, typeId), dryRun: true });
    expect(dry).toMatchObject({ ok: true, data: { dryRun: true } });
    expect(s.call('command.run', { name: 'wall.list' }).data).toHaveLength(0);
    const r = s.call('command.run', { name: 'wall.chain', args: wallArgs(storeyId, typeId) });
    expect(r.ok).toBe(true);
    const data = r.data as { created: string[]; diff: { elements: { added: string[] } } };
    expect(data.diff.elements.added).toEqual(data.created);
    expect(s.call('command.run', { name: 'wall.list' }).data).toHaveLength(1);
    // Zápis přes command.run jde do záznamu pro přehrání pod jménem příkazu.
    expect(s.writes.map((w) => w.name)).toEqual(['wall.chain']);
  });

  it(`${P}: mimo dávku vlastní krok „AI: …“, v dávce jeden krok`, () => {
    const { s, storeyId, typeId } = session('AI: ');
    const [id] = (
      s.call('command.run', { name: 'wall.chain', args: wallArgs(storeyId, typeId) }).data as {
        created: string[];
      }
    ).created;
    s.call('ai.batch', { action: 'begin', label: 'Zvětšit' });
    s.call('command.run', { name: 'wall.move', args: { wallIds: [id], vector: { x: 0, y: 500 } } });
    s.call('command.run', { name: 'wall.move', args: { wallIds: [id], vector: { x: 0, y: 500 } } });
    expect(s.call('ai.batch', { action: 'commit' }).ok).toBe(true);
    expect(s.call('history.undo').data).toMatchObject({ undone: 'AI: Zvětšit' });
    expect(s.call('history.undo').data).toMatchObject({ undone: expect.stringMatching(/^AI: /) });
  });

  it(`${P}: neznámé jméno, nástroj sezení, špatné parametry a schéma – čitelné chyby, model stojí`, () => {
    const { s, storeyId, typeId } = session();
    const before = s.model;
    const unknown = s.call('command.run', { name: 'wall.mov', args: {} });
    expect(unknown.error?.code).toBe('unknown-tool');
    expect(unknown.error?.message).toMatch(/wall\.move/);
    for (const name of ['eval', 'project.open', 'app.reload', 'fs.writeFile'])
      expect(s.call('command.run', { name }).error?.code, name).toBe('unknown-tool');
    expect(s.call('command.run', { name: 'ai.batch', args: { action: 'begin' } }).error?.message).toMatch(
      /ai_batch/,
    );
    expect(s.call('command.run', { name: 'wall.list', args: [] }).error?.code).toBe('invalid-params');
    expect(s.call('command.run', { name: 'wall.list', extra: 1 }).error?.code).toBe('invalid-params');
    const bad = s.call('command.run', {
      name: 'wall.chain',
      args: { ...wallArgs(storeyId, typeId), points: [{ x: 0 }] },
    });
    expect(bad.error?.code).toBe('invalid-params');
    expect(s.model).toBe(before);
  });

  it(`${P}: přímé volání mimo sadu se dál odmítne – obecná cesta je jen command.run`, () => {
    const { s } = session();
    expect(s.call('wall.list').error?.message).toMatch(/command_find/);
  });
});

describe('fronta 42-2, MV1209-5: dotazy přes command.run', () => {
  it('fronta MV1209-5: dotaz s dryRun: true se neprovede mlčky – chyba s radou', () => {
    const { s } = session();
    const r = s.call('command.run', { name: 'project.info', dryRun: true });
    expect(r.ok).toBe(false);
    expect(r.error?.message).toMatch(/project\.info je dotaz .*bez dryRun/);
    expect(s.call('command.run', { name: 'project.info', dryRun: false }).ok).toBe(true);
  });

  it('fronta 42-2: project.info vrací počty všech druhů prvků, i nulové', () => {
    const { s, storeyId, typeId } = session();
    s.call('command.run', { name: 'wall.chain', args: wallArgs(storeyId, typeId) });
    const { counts } = s.call('command.run', { name: 'project.info' }).data as {
      counts: Record<string, number>;
    };
    expect(Object.keys(counts)).toHaveLength(ELEMENT_KINDS.length);
    expect(counts).toMatchObject({
      walls: allWalls(s.model).length,
      slabs: 0,
      roofs: 0,
      openings: 0,
      rooms: 0,
      items: 0,
      dimensions: 0,
    });
    expect(counts['walls']).toBeGreaterThan(0);
  });
});
