// Nahrané soubory v projektu, záloze, schránce a knihovně Moje atypy (navrh-atyp-nabytek-2 3.12, atyp A6).
import { expect, it } from 'vitest';
import { parseAtypEntry, entryObject } from '../atyp-library/file.ts';
import { AtypLibraryStore } from '../atyp-library/store.ts';
import type { AtypEntry, AtypKind } from '../atyp-library/types.ts';
import { cabinetSolids } from '../cabinet/solids.ts';
import { project, type Project } from '../clipboard/testing.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { MemoryArchive } from '../persistence/memory-archive.ts';
import { MemoryPlatform } from '../persistence/memory-platform.ts';
import { ProjectArchive } from '../persistence/project-archive.ts';
import { parseProject, serializeProject } from '../persistence/project-file.ts';
import { LOGO_SVG, pngData } from './testing.ts';

const A6 = 'navrh-atyp-nabytek-2 3.12 / A6';
const must = <T>(v: T | undefined | null): T => v ?? expect.fail('Chybí očekávaná hodnota');

function withLogo(p: Project) {
  const id = must(
    p.run('cabinet.create', {
      ...{ storeyId: p.storeyId, point: { x: 0, y: 0 }, width: 900, height: 900, depth: 500, doors: 1 },
    })[0],
  );
  const host = p.model.cabinets[id]?.boards.find((b) => b.role === 'door')?.id;
  const [svg] = p.run('asset.add', { name: 'logo.svg', data: LOGO_SVG });
  const [png] = p.run('asset.add', { name: 'foto.png', data: pngData(120, 40) });
  p.run('cabinet.addGraphic', { cabinetId: id, host, assetId: svg, width: 300, top: 20 });
  p.run('cabinet.addGraphic', { cabinetId: id, host, assetId: png, width: 300, bottom: 20 });
  return { id, svg: must(svg), png: must(png) };
}

it(`${A6}: soubor projektu nese loga a otevře se stejný; skript z původního SVG v něm není`, () => {
  const a = project(0);
  withLogo(a);
  const text = serializeProject(a.model);
  expect(text).not.toContain('<svg');
  const back = parseProject(text);
  expect(back.ok && back.model.assets).toEqual(a.model.assets);
});

it(`${A6}: záloha ukládá PNG jednou vedle verzí`, async () => {
  const a = project(0);
  const { png } = withLogo(a);
  const store = new MemoryArchive();
  const archive = new ProjectArchive(store, () => new Date(1_800_000_000_000), 5);
  await archive.save({ model: a.model, kind: 'auto', dirty: true });
  const data = (must(a.model.assets[png]) as { data: string }).data;
  for (const v of store.versions.values()) expect(v.text).not.toContain(data);
  const back = await archive.loadLatest(a.model.project.id);
  expect(back.ok && back.model.assets).toEqual(a.model.assets);
});

it(`${A6}: balíček knihovny Moje atypy nese i obrázky a v jiném projektu je grafika celá`, async () => {
  const a = project(0);
  const b = project(1);
  const { id } = withLogo(a);
  a.run('asset.add', { name: 'cizi.png', data: pngData(5, 5) });
  const r = a.query<{ kind: AtypKind; package: AtypEntry['package'] }>('atypLibrary.pack', { id });
  const store = new AtypLibraryStore(new MemoryPlatform(() => new Date('2026-12-27T10:00:00Z')));
  const saved = await store.save(JSON.parse(JSON.stringify(r.package)), { name: 'Pult', kind: r.kind });
  const entry = parseAtypEntry(JSON.parse(JSON.stringify(entryObject(saved))));
  if (!entry.ok) throw new Error(entry.error);
  // Jen soubory, které atyp používá.
  expect(
    Object.values(entry.entry.package.model.assets)
      .map((x) => x.name)
      .sort(),
  ).toEqual(['foto.png', 'logo.svg']);
  const placed = b.run('atypLibrary.place', {
    ...{ entry: entryObject(saved), storeyId: b.storeyId, point: { x: 0, y: 0 } },
  });
  expect(checkIntegrity(b.model)).toEqual([]);
  expect(Object.keys(b.model.assets)).toHaveLength(2);
  const g = must(b.model.cabinets[must(placed[0])]).fittings ?? [];
  expect(g.map((f) => f.kind)).toEqual(['graphic', 'graphic']);
  for (const f of g)
    if (f.graphic?.source.kind === 'asset') expect(b.model.assets[f.graphic.source.assetId]).toBeDefined();
});

it(`${A6}: soubor použitý v uloženém typu skříně nejde smazat, i když skříň už v projektu není`, () => {
  const a = project(0);
  const { id, svg } = withLogo(a);
  const [type] = a.run('cabinetType.save', { cabinetId: id, name: 'Recepce' });
  a.run('selection.delete', { cabinetIds: [id] });
  expect(() => a.run('asset.remove', { assetId: svg })).toThrow(/typ Recepce/);
  const q = a.query<{ assets: { id: string; usedBy: string[] }[] }>('cabinet.graphics', {});
  expect(q.assets.find((x) => x.id === svg)?.usedBy).toEqual([type]);
});

it(`${A6}: převzatý typ skříně přinese své logo, opakované převzetí ho nezdvojí`, () => {
  const a = project(1);
  const { id } = withLogo(a);
  a.run('asset.add', { name: 'cizi.png', data: pngData(5, 5) });
  a.run('cabinetType.save', { cabinetId: id, name: 'Recepce' });
  a.run('cabinetType.save', { cabinetId: id, name: 'Recepce 2' });
  const b = project(2);
  const source = JSON.parse(serializeProject(a.model)) as unknown;
  for (const name of ['Recepce', 'Recepce 2']) {
    b.run('project.applyStandards', { source, parts: { cabinetTypes: [name] } });
    expect(
      Object.values(b.model.assets)
        .map((x) => x.name)
        .sort(),
    ).toEqual(['foto.png', 'logo.svg']);
    expect(checkIntegrity(b.model, { errorsOnly: true })).toEqual([]);
  }
});

it(`${A6}, základ 35: poškozený záznam grafiky skříň neshodí, kontrola ho nahlásí`, () => {
  const a = project(0);
  const { id } = withLogo(a);
  const c = must(a.model.cabinets[id]);
  for (const graphic of [
    {},
    { source: { kind: 'constructor' } },
    { source: { kind: 'asset', assetId: 'x' } },
  ]) {
    const bad = { ...c, fittings: c.fittings?.map((f) => ({ ...f, graphic })) } as unknown as typeof c;
    const m = { ...a.model, cabinets: { [id]: bad } };
    expect(cabinetSolids(m, bad).length).toBeGreaterThan(0);
    expect(checkIntegrity(m).some((i) => /grafika na dílci je poškozená/.test(i.message))).toBe(true);
  }
});
