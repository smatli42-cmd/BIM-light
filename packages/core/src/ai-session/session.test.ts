import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { validate } from '../commands/schema.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample } from '../samples/build.ts';
import { STAIR_AI_HALL } from '../samples/scenes-schodiste-ai.ts';
import { AiSession, aiTools } from './session.ts';
import { STAIR_TOOLSET } from './toolset.ts';

const P = 'navrh-schodiste-2 / K0';

const STRAIGHT = [
  {
    kind: 'flight',
    left: [
      { x: 0, y: 300 },
      { x: 0, y: 4900 },
    ],
    right: [
      { x: 1000, y: 300 },
      { x: 1000, y: 4900 },
    ],
  },
];

function hall() {
  const newId = sequentialIds();
  const s = new AiSession(buildSample(STAIR_AI_HALL, newId), { newId });
  const storeyId = (s.call('project.summary').data as { storeys: { id: string }[] }).storeys[0]?.id ?? '';
  return { s, storeyId };
}

const stairs = (s: AiSession) => Object.keys(s.model.stairs).length;

describe(`${P}: kurátorovaná sada nástrojů pro AI`, () => {
  const registry = createCoreRegistry();

  it(`${P}: každý nástroj sady je v registru a má 2–3 příklady, které projdou schématem`, () => {
    for (const name of STAIR_TOOLSET)
      expect(registry.get(name) ?? registry.getQuery(name), name).toBeTruthy();
    for (const t of aiTools()) {
      expect(t.examples?.length ?? 0, t.name).toBeGreaterThan(0);
      if (t.name !== 'project.summary' && !t.name.endsWith('.list') && t.name !== 'history.undo')
        expect(t.examples?.length ?? 0, t.name).toBeGreaterThanOrEqual(2);
      for (const ex of t.examples ?? [])
        expect(validate(t.inputSchema, ex), `${t.name} ${JSON.stringify(ex)}`).toEqual([]);
    }
  });

  it(`${P}: příklady v registru projdou i základním schématem (bez dryRun – ten přidává až sezení AI)`, () => {
    for (const t of registry.toolDescriptions())
      for (const ex of t.examples ?? [])
        expect(validate(t.inputSchema, ex), `${t.name} ${JSON.stringify(ex)}`).toEqual([]);
  });

  it(`${P}: zápisy mají dryRun, dotazy ne`, () => {
    for (const t of aiTools().filter((x) => STAIR_TOOLSET.includes(x.name as never))) {
      const shapes = t.inputSchema.oneOf ?? [t.inputSchema];
      for (const sh of shapes) expect('dryRun' in (sh.properties ?? {}), t.name).toBe(!t.readOnly);
    }
  });

  it(`${P}: opravy ze stair.check volají jen nástroje sady (jinak by je AI nemohla zavolat)`, () => {
    const { s, storeyId } = hall();
    const id = (s.call('stair.create', { storeyId, footprint: STRAIGHT }).data as { created: string[] })
      .created[0];
    const fixes = (
      s.call('stair.check', { stairId: id }).data as { findings: { fixes?: { command: string }[] }[] }[]
    )
      .flatMap((r) => r.findings)
      .flatMap((f) => f.fixes ?? []);
    expect(fixes.length).toBeGreaterThan(0);
    for (const f of fixes) expect(STAIR_TOOLSET).toContain(f.command);
  });

  it(`${P}: nástroj mimo sadu se odmítne čitelně`, () => {
    const { s } = hall();
    expect(s.call('wall.delete', { wallIds: [] }).error?.code).toBe('unknown-tool');
  });
});

describe(`${P}: odpověď na zápis – rozdíl a nálezy, nanečisto`, () => {
  it(`${P}: zápis vrátí rozdíl, souhrn schodiště a nálezy, které přibyly`, () => {
    const { s, storeyId } = hall();
    const r = s.call('stair.create', { storeyId, footprint: STRAIGHT });
    const d = r.data as {
      diff: { stairs: { added: string[] } };
      findings: { added: { key: string }[]; open: number };
      stairs: { label: string }[];
    };
    expect(d.diff.stairs.added).toHaveLength(1);
    expect(d.findings.added.map((f) => f.key)).toContain('railing');
    expect(d.findings.open).toBe(d.findings.added.length);
    expect(d.stairs[0]?.label).toMatch(/×/);
  });

  it(`${P}: oprava hlásí, co zmizelo`, () => {
    const { s, storeyId } = hall();
    const id = (s.call('stair.create', { storeyId, footprint: STRAIGHT }).data as { created: string[] })
      .created[0];
    const r = s.call('railing.createOnStair', { stairId: id, side: 'right' });
    expect(
      (r.data as { findings: { removed: { key: string }[] } }).findings.removed.map((f) => f.key),
    ).toEqual(['railing']);
  });

  it(`${P}: dryRun vrátí rozdíl, ale model ani Zpět nezmění`, () => {
    const { s, storeyId } = hall();
    const before = s.model;
    const r = s.call('stair.create', { storeyId, footprint: STRAIGHT, dryRun: true });
    expect((r.data as { dryRun: boolean }).dryRun).toBe(true);
    expect(s.model).toBe(before);
    expect(s.call('history.undo').ok).toBe(false);
  });

  it(`${P}: chybný zápis nanečisto vrátí chybu a model nechá`, () => {
    const { s } = hall();
    const before = s.model;
    expect(s.call('stair.create', { storeyId: 'nic', footprint: STRAIGHT, dryRun: true }).error?.code).toBe(
      'not-found',
    );
    expect(s.model).toBe(before);
  });
});

describe(`${P}: ai.batch – dávka je jeden krok Zpět`, () => {
  it(`${P}: commit sloučí zápisy do jednoho kroku; Zpět vrátí celou dávku`, () => {
    const { s, storeyId } = hall();
    const start = s.model;
    s.call('ai.batch', { action: 'begin', label: 'Schodiště' });
    const id = (s.call('stair.create', { storeyId, footprint: STRAIGHT }).data as { created: string[] })
      .created[0];
    s.call('railing.createOnStair', { stairId: id, side: 'both' });
    const c = s.call('ai.batch', { action: 'commit' }).data as {
      steps: number;
      diff: { railings: { added: string[] } };
    };
    expect(c.steps).toBe(1);
    expect(c.diff.railings.added).toHaveLength(2);
    expect(s.call('history.undo').ok).toBe(true);
    expect(s.model).toBe(start);
    expect(s.call('history.undo').ok).toBe(false);
  });

  it(`${P}: rollback vrátí stav při begin; dvojí begin a Zpět uvnitř dávky se odmítnou`, () => {
    const { s, storeyId } = hall();
    const start = s.model;
    s.call('ai.batch', { action: 'begin' });
    expect(s.call('ai.batch', { action: 'begin' }).ok).toBe(false);
    s.call('stair.create', { storeyId, footprint: STRAIGHT });
    expect(s.call('history.undo').ok).toBe(false);
    expect(s.batchOpen).toBe(true);
    s.call('ai.batch', { action: 'rollback' });
    expect(s.model).toBe(start);
    expect(stairs(s)).toBe(0);
    expect(s.call('ai.batch', { action: 'commit' }).ok).toBe(false);
  });

  it(`${P} / RD-1: dryRun v živém programu nechá krok Znovu, nejstarší krok Zpět a nic neohlásí`, () => {
    const newId = sequentialIds();
    const editor = new Editor(buildSample(STAIR_AI_HALL, newId), {
      registry: createCoreRegistry(),
      newId,
      historyLimit: 2,
    });
    const storey = (name: string, elevation: number) => ({ name, elevation, height: 3000 });
    for (const [i, n] of ['A', 'B', 'C'].entries())
      editor.execute('storey.create', storey(n, 9000 + 3000 * i));
    editor.undo();
    const s = new AiSession(editor.model, { newId, editor });
    let events = 0;
    editor.subscribe(() => events++);
    const args = storey('D', 30000);
    expect(s.call('command.run', { name: 'storey.create', args, dryRun: true }).ok).toBe(true);
    expect([editor.canRedo, events]).toEqual([true, 0]);
    editor.redo();
    s.call('command.run', { name: 'storey.create', args, dryRun: true });
    expect(editor.history).toHaveLength(2);
    editor.undo();
    editor.undo();
    expect(Object.values(editor.model.storeys).map((x) => x.name)).toContain('A');
    expect(Object.values(editor.model.storeys).map((x) => x.name)).not.toContain('B');
  });

  it(`${P}: dryRun uvnitř dávky nerozbije dávku – commit je pořád jeden krok Zpět`, () => {
    const { s, storeyId } = hall();
    const start = s.model;
    s.call('ai.batch', { action: 'begin' });
    const id = (s.call('stair.create', { storeyId, footprint: STRAIGHT }).data as { created: string[] })
      .created[0];
    const mid = s.model;
    s.call('railing.createOnStair', { stairId: id, side: 'both', dryRun: true });
    expect(s.model).toBe(mid);
    s.call('railing.createOnStair', { stairId: id, side: 'right' });
    expect((s.call('ai.batch', { action: 'commit' }).data as { steps: number }).steps).toBe(1);
    expect(Object.keys(s.model.railings)).toHaveLength(1);
    expect(s.call('history.undo').ok).toBe(true);
    expect(s.model).toBe(start);
    expect(s.call('history.undo').ok).toBe(false);
  });
});

describe(`${P}: zápis beze změny`, () => {
  it(`fronta 01-19 – ${P}: příkaz beze změny není v záznamu zápisů ani v krocích Zpět`, () => {
    const { s } = hall();
    const storey = Object.values(s.model.storeys)[0]!;
    const same = { name: 'storey.update', args: { storeyId: storey.id, height: storey.height } };
    expect(s.call('command.run', same).ok).toBe(true);
    expect(s.writes).toEqual([]);
    expect(s.call('history.undo').ok).toBe(false);
  });
});
