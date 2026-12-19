// AI scénář – vlastní kus nábytku z popisu (docs/navrh-p2b-sablony.md 2, 6; PS5): AI v otevřeném programu
// přečte jazyk šablon, složí definici, ověří ji (evaluate, flex), v jedné dávce ji uloží a vloží a zkontroluje
// obrázkem; celé = jeden krok Zpět „AI: …“. Chybný vzorec vrátí cestu a návrh opravy a nic nezapíše.
import { describe, expect, it } from 'vitest';
import { AiSession } from '../ai-session/session.ts';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { createGlobalId, sequentialIds } from '../ids/index.ts';
import type { CustomTemplateDef } from '../item-template/custom-types.ts';
import { createEmptyProject } from '../model/create.ts';
import { must } from './scenario-helpers.ts';

const P = 'navrh-p2b-sablony / PS5';

/** „Stolek 1200 × 600, deska 40, 4 nohy 50 × 50, police 150 nad zemí“ – jak ho AI složí podle příkladu. */
const TABLE: CustomTemplateDef = {
  name: 'Stolek s policí',
  markPrefix: 'ST',
  function: 'furniture',
  mounts: ['free'],
  params: [
    { key: 'šířka', label: 'Šířka', unit: 'mm', default: 1200, min: 800, max: 1600 },
    { key: 'hloubka', label: 'Hloubka', unit: 'mm', default: 600, min: 400, max: 800 },
    { key: 'výška', label: 'Výška', unit: 'mm', default: 420, min: 350, max: 500 },
    { key: 'tloušťka', label: 'Tloušťka desky', unit: 'mm', default: 40, min: 20, max: 60 },
    { key: 'noha', label: 'Noha', unit: 'mm', default: 50, min: 40, max: 80 },
  ],
  roles: [{ key: 'top', label: 'Deska' }],
  parts: [
    {
      id: 'd',
      name: 'Deska',
      role: 'top',
      shape: { kind: 'box' },
      ...{ x: '0', y: '0', z: 'výška - tloušťka', dx: 'šířka', dy: 'hloubka', dz: 'tloušťka' },
    },
    {
      id: 'n',
      name: 'Noha',
      role: 'top',
      shape: { kind: 'box' },
      ...{ x: '0', y: '0', z: '0', dx: 'noha', dy: 'noha', dz: 'výška - tloušťka' },
      mirror: 'x',
      repeat: { count: '2', dy: 'hloubka - noha' },
    },
    {
      id: 'p',
      name: 'Police',
      role: 'top',
      shape: { kind: 'box' },
      ...{ x: 'noha', y: 'noha', z: '150', dx: 'šířka - 2*noha', dy: 'hloubka - 2*noha', dz: '18' },
    },
  ],
};

function live() {
  const registry = createCoreRegistry();
  const app = new Editor(createEmptyProject(sequentialIds(), 'Ukázkový dům'), {
    registry,
    newId: createGlobalId,
  });
  const ai = new AiSession(app.model, { registry, editor: app, stepPrefix: 'AI: ' });
  const run = (name: string, args: object = {}) => ai.call('command.run', { name, args });
  const storeyId = must(Object.keys(app.model.storeys)[0]);
  const viewId = must(Object.keys(app.model.views)[0]);
  return { app, ai, run, storeyId, viewId };
}

describe(`AI scénář: ${P} – vlastní kus nábytku z popisu`, () => {
  it(`${P} / 2: language → evaluate → flex → dávka (create, place, render) → jeden krok „AI: …“`, () => {
    const { app, ai, run, storeyId, viewId } = live();
    const lang = run('itemTemplate.language');
    expect(lang.ok).toBe(true);
    expect(JSON.stringify(lang.data)).toMatch(/konferenční stolek|Konferenční stolek/);
    const ev = run('itemTemplate.evaluate', { definition: TABLE });
    expect(ev.data).toMatchObject({ issues: [], failed: [], envelope: { w: 1200, d: 600, h: 420 } });
    expect(run('itemTemplate.flex', { definition: TABLE }).data).toMatchObject({ ok: true });

    expect(ai.call('ai.batch', { action: 'begin', label: 'Stolek s policí' }).ok).toBe(true);
    const made = run('itemTemplate.create', { definition: TABLE });
    const template = must((made.data as { created: string[] }).created[0]);
    const placed = run('item.place', { template, storeyId, point: { x: 2000, y: 1500 } });
    expect(placed.ok).toBe(true);
    const shot = run('drawing.render', { viewId });
    expect(shot.ok).toBe(true);
    expect((shot.data as { svg: string }).svg).toContain('<svg');
    expect(ai.call('ai.batch', { action: 'commit' })).toMatchObject({ ok: true, data: { steps: 1 } });
    expect(app.history).toEqual(['AI: Stolek s policí']);

    const rows = run('item.list').data as { items: { size: object }[] };
    expect(rows.items).toHaveLength(1);
    expect(rows.items[0]?.size).toMatchObject({ width: 1200, depth: 600, height: 420 });
  });

  it(`${P} / 3: chybný vzorec – cesta a návrh opravy, nic se nezapíše`, () => {
    const { app, run } = live();
    const before = app.model;
    const bad = {
      ...TABLE,
      parts: TABLE.parts.map((p) => (p.id === 'd' ? { ...p, dz: 'tloustka' } : p)),
    };
    const message = 'parts[0].dz: neznámá míra „tloustka“ – myslel jste „tloušťka“?';
    const ev = run('itemTemplate.evaluate', { definition: bad }).data as { issues: unknown[] };
    expect(JSON.stringify(ev.issues)).toContain('neznámá míra „tloustka“ – myslel jste „tloušťka“?');
    const made = run('itemTemplate.create', { definition: bad });
    expect(made.ok).toBe(false);
    expect(made.error?.message).toContain(message);
    expect(app.model).toBe(before);
  });
});
