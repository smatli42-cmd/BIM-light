import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import { createEmptyProject } from '../model/create.ts';
import { roofWindowList } from '../queries/roof-windows.ts';

const N = 'navrh-stresni-okna 3.5 (kontroly)';

function scene() {
  const newId = sequentialIds();
  const ed = new Editor(createEmptyProject(newId, 'Test'), { registry: createCoreRegistry(), newId });
  const storeyId = Object.keys(ed.model.storeys)[0] as string;
  const run = <T>(name: string, p: unknown): T => {
    const r = ed.execute(name, p);
    if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
    return r.created as T;
  };
  const typeId = Object.values(ed.model.roofTypes).find((t) => t.name.startsWith('Šikmá'))?.id;
  run('roof.create', {
    storeyId,
    typeId,
    rect: { a: { x: 0, y: 0 }, b: { x: 10000, y: 8000 } },
    shape: 'gable',
    slope: 45,
    refOffset: 800,
  });
  const place = (x: number, sill: number, template = 'stresni-kyvne-78x118') =>
    run<string[]>('roofWindow.place', { point: { x, y: 2000 }, template, sill })[0] as string;
  const warnings = (id: string) =>
    (roofWindowList.run(ed.model, {}) as { id: string; warnings: string[] }[]).find((r) => r.id === id)
      ?.warnings ?? [];
  return { run, place, warnings };
}

describe(N, () => {
  it(`${N}: horní hrana pod 1850 – varování; SH 1100 při 45° už ne`, () => {
    const { place, warnings } = scene();
    expect(warnings(place(3000, 1000)).join()).toMatch(/horní hrana 1834 mm je pod 1850/);
    expect(warnings(place(6000, 1100))).toEqual([]);
  });

  it(`${N}: hranice z projektu (project.setRoofWindowRules)`, () => {
    const { run, place, warnings } = scene();
    const id = place(3000, 1000);
    run('project.setRoofWindowRules', { headMin: 1800 });
    expect(warnings(id)).toEqual([]);
  });

  it(`${N}: dvě okna blíž než 100 mm – varování u obou`, () => {
    const { place, warnings } = scene();
    const a = place(3000, 1100);
    const b = place(3000 + 830 + 50, 1100);
    expect(warnings(a).join()).toMatch(/blíž než 100 mm/);
    expect(warnings(b).join()).toMatch(/blíž než 100 mm/);
  });

  it(`${N}: okno přes hřeben – varování o hraně roviny`, () => {
    const { place, warnings } = scene();
    // Hřeben je ve výšce 800 + 4000 = 4800; SH 4200 + otvor 1230·sin 45° přes něj.
    expect(warnings(place(3000, 4200)).join()).toMatch(/hranu roviny/);
  });

  it(`${N}: výlez – bez kontroly výšek (není okno na výhled)`, () => {
    const { place, warnings } = scene();
    expect(warnings(place(3000, 800, 'stresni-vylez-55x78'))).toEqual([]);
  });
});
