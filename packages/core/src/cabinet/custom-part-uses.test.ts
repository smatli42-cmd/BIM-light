// Vlastní díly nábytku (docs/STAV-tvary-3d.md, D 6–7): kresba, kolize, úprava a mazání šablony, přenos schránkou
// a zrcadlení.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { errors, pack, project, type Project } from '../clipboard/testing.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { TRAPEZOID_FRAME, X_FRAME } from '../item-template/example-parts.ts';
import { fixture } from '../testing/fixture.ts';
import { partHits } from './part-clash.ts';
import { cabinetClashes } from './clash.ts';
import { cabinetCustomParts } from './custom-parts.ts';
import { cabinetSolids } from './solids.ts';
import type { Cabinet } from './types.ts';

const P = 'STAV-tvary-3d / D';
type F = ReturnType<typeof fixture>;
const err = (f: F, name: string, p: unknown) => {
  const r = f.editor.execute(name, p);
  return r.ok ? '' : r.error.message;
};

function table(basePart: object = { template: 'x-frame' }) {
  const f = fixture();
  const at = { storeyId: f.storeyId, point: vec(0, 0) };
  const [id] = f.run('cabinet.createTable', { ...at, width: 1800, depth: 800, height: 750, basePart });
  const c = () => f.model.cabinets[id as string] as Cabinet;
  return { f, id: id as string, c, typeId: () => c().table?.baseTypeId as string };
}
const templateId = (f: F, name: string) =>
  Object.values(f.model.itemTemplates).find((t) => t.name === name)?.id;

describe(`${P} 6: kolize vlastních dílů`, () => {
  it(`${P} 6: podnož pod stolem sama se sebou ani s deskou nenaráží; konzole ve skříni také ne`, () => {
    for (const template of ['x-frame', 'trapezoid-frame']) {
      const { f } = table({ template });
      expect(cabinetClashes(f.model)).toEqual([]);
    }
  });

  it(`${P} 6: konzole vyšší než mezera pod policí narazí do spodní police a hláška řekne kam`, () => {
    const f = fixture();
    const at = { storeyId: f.storeyId, point: vec(0, 0) };
    const [id] = f.run('cabinet.create', { ...at, width: 900, height: 800, depth: 300 });
    f.run('cabinet.setSpace', { cabinetId: id, path: [], front: 'none', shelves: 4 });
    const c = f.model.cabinets[id as string] as Cabinet;
    const shelves = c.boards.filter((b) => b.role === 'shelfAdjustable' || b.role === 'shelfFixed');
    const host = shelves.sort((a, b) => b.z - a.z)[0]?.id;
    const part = { template: 'bent-bracket' };
    f.run('cabinet.addFitting', { cabinetId: id, kind: 'bracket', host, count: 2, part });
    const [hit, ...rest] = cabinetClashes(f.model);
    expect(rest).toEqual([]);
    expect(hit).toMatchObject({ kind: 'partClash', cabinetId: id, otherId: id });
    expect(hit?.message).toMatch(/podpěra police Ohýbaná konzole \(2 ks\) naráží do dílce/);
    const kinds = f.editor.query('model.check', {});
    expect(kinds.ok && JSON.stringify(kinds.data)).toMatch(/partClash/);
  });

  it(`${P} 6: hloubka nárazu je z celého průniku, ne z jedné vrstvy výšky`, () => {
    const { f, c } = table({ template: 'x-frame' });
    const top = c().boards[0]!;
    // Svislá deska 400 mm přes rám u levého konce stolu.
    const board = { ...top, id: 'dX', gen: undefined, outline: undefined, orientation: 'front' as const };
    const extra = { ...board, x: 0, y: 380, z: 100, length: 400, width: 500, thickness: 40 } as never;
    const [hit] = partHits(f.model, { ...c(), boards: [...c().boards, extra] });
    expect(hit?.boardId).toBe('dX');
    expect(hit?.depth).toBeGreaterThan(30);
  });

  it(`${P} 5: police mělčí než podpěra – příkaz ji odmítne, po zúžení police to řekne kontrola`, () => {
    const f = fixture();
    const [id] = f.run('cabinet.create', {
      storeyId: f.storeyId,
      point: vec(0, 0),
      width: 900,
      height: 400,
      depth: 250,
    });
    f.run('cabinet.fromTemplate', { cabinetId: id, template: 'shelf-wall' });
    const c = () => f.model.cabinets[id as string] as Cabinet;
    const ids = { cabinetId: id, fittingId: c().fittings![0]!.id };
    const part = { template: 'bent-bracket' };
    f.run('cabinet.updateFitting', { ...ids, part });
    expect(cabinetClashes(f.model)).toEqual([]);
    f.run('cabinet.setBoard', { cabinetId: id, boardId: c().boards[0]!.id, width: 60 });
    expect(cabinetClashes(f.model).map((x) => x.message)).toEqual([
      expect.stringMatching(/Podpěra Ohýbaná konzole .* je hlubší než police/),
    ]);
    f.run('cabinet.updateFitting', { ...ids, part: null });
    const r = f.editor.execute('cabinet.updateFitting', { ...ids, part });
    expect(!r.ok && r.error.message).toMatch(/je hlubší než police/);
  });

  it(`${P} 8: dotaz cabinet.fittings vrátí i kvádry vlastní podpěry`, () => {
    const f = fixture();
    const [id] = f.run('cabinet.create', {
      storeyId: f.storeyId,
      point: vec(0, 0),
      width: 900,
      height: 400,
      depth: 250,
    });
    f.run('cabinet.fromTemplate', { cabinetId: id, template: 'shelf-wall' });
    f.run('cabinet.updateFitting', { cabinetId: id, fittingId: 'k1', part: { template: 'bent-bracket' } });
    const r = f.editor.query('cabinet.fittings', { cabinetId: id });
    const data = (r.ok ? r.data : null) as { cabinets: { fittings: { items: unknown[] }[] }[] } | null;
    expect(data?.cabinets[0]?.fittings[0]?.items).toHaveLength(2);
  });
});

describe(`${P} 7: úprava a smazání šablony`, () => {
  it(`${P} 7: úprava šablony se promítne do všech použití`, () => {
    const { f, id, c, typeId } = table();
    f.run('selection.copy', { cabinetIds: [id], vector: vec(0, 3000) });
    expect(Object.keys(f.model.cabinets)).toHaveLength(2);
    const params = X_FRAME.params.map((p) => (p.key === 'jekl_š' ? { ...p, default: 100 } : p));
    const tpl = templateId(f, 'Rám X');
    f.run('itemType.update', { typeId: typeId(), params: { jekl_š: 100 } });
    f.run('itemTemplate.update', { id: tpl, definition: { ...X_FRAME, params } });
    const widths = Object.values(f.model.cabinets).flatMap((x) =>
      cabinetCustomParts(f.model, x).map((p) => p.box.dx),
    );
    expect(widths).toEqual([100, 100, 100, 100]);
    expect(c().table?.baseTypeId).toBe(typeId());
  });

  it(`${P} 7: použitou šablonu ani typ smazat nejde, hláška vypíše místa; po náhradě ano i s typem`, () => {
    const { f, id, typeId } = table();
    const tpl = templateId(f, 'Rám X');
    expect(err(f, 'itemTemplate.delete', { id: tpl })).toMatch(/používají typy .*\(podnož stolu\)/);
    expect(err(f, 'itemType.delete', { typeId: typeId() })).toMatch(/podnož stolu/);
    expect(
      err(f, 'itemTemplate.update', {
        id: tpl,
        definition: { ...X_FRAME, mounts: ['shelfSupport'], takes: {} },
      }),
    ).toMatch(/podnož stolu/);
    f.run('cabinet.setTable', { cabinetId: id, basePart: { template: 'trapezoid-frame' } });
    f.run('itemTemplate.delete', { id: tpl });
    expect(Object.values(f.model.itemTypes).map((t) => t.name)).toEqual(['Rám lichoběžník']);
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it(`${P} 7: zmenšené meze šablony výšku stolu srovnají a oznámí to`, () => {
    const { f, c } = table({ template: 'trapezoid-frame' });
    const params = TRAPEZOID_FRAME.params.map((p) =>
      p.key === 'výška' ? { ...p, default: 700, max: 700 } : p,
    );
    const r = f.editor.execute('itemTemplate.update', {
      id: templateId(f, 'Rám lichoběžník'),
      definition: { ...TRAPEZOID_FRAME, params },
    });
    expect(r.ok && r.notes?.join()).toMatch(/pevnou výšku/);
    expect(c().table?.height).toBe(725);
  });

  it(`${P} 7: celistvost hlásí chybějící typ podnože i podpěry`, () => {
    const { f, c } = table();
    const gone = { ...f.model, itemTypes: {} };
    expect(JSON.stringify(checkIntegrity(gone))).toMatch(/table\.baseTypeId/);
    expect(cabinetSolids(gone, c()).some((s) => s.part)).toBe(false);
  });
});

describe(`${P} 3: zrcadlení`, () => {
  it(`${P} 3: druhá podnož je zrcadlem první (nesouměrný tvar míří ven na obě strany)`, () => {
    const { f, c } = table();
    const skew = {
      ...X_FRAME,
      name: 'Nesouměrná',
      parts: [
        ...X_FRAME.parts,
        {
          id: 'v',
          name: 'Výstupek',
          role: 'metal',
          shape: { kind: 'box' },
          ...{ x: '0', y: '0', z: '0', dx: '10', dy: 'hloubka', dz: '5' },
        },
      ],
    };
    const [tpl] = f.run('itemTemplate.create', { definition: skew });
    f.run('cabinet.setTable', { cabinetId: c().id, basePart: { template: tpl }, baseCount: 2 });
    const xs = (id: string) => {
      const pts = cabinetSolids(f.model, c())
        .filter((s) => s.boardId === id && s.key.includes(`${id}:2`))
        .flatMap((s) => s.faces.flat().map((p) => p.x));
      return [Math.min(...pts), Math.max(...pts)].map(Math.round);
    };
    const [a, b] = [xs('base:1'), xs('base:2')];
    expect((a[1] ?? 0) - (a[0] ?? 0)).toBe(10);
    expect((a[0] ?? 0) + (b[1] ?? 0)).toBe((a[1] ?? 0) + (b[0] ?? 0));
    expect(Math.abs((b[1] ?? 0) - (a[0] ?? 0))).toBe(1700);
  });
});

/** Skříň s policí na dvou ohýbaných konzolích v projektu `p`. */
function shelfIn(p: Project): Id {
  const at = { storeyId: p.storeyId, point: vec(0, 0) };
  const [id] = p.run('cabinet.create', { ...at, width: 900, height: 800, depth: 300 });
  p.run('cabinet.setSpace', { cabinetId: id, path: [], front: 'none', shelves: 1 });
  const host = p.model.cabinets[id as Id]?.boards.find((b) => b.role.startsWith('shelf'))?.id;
  const part = { template: 'bent-bracket' };
  p.run('cabinet.addFitting', { cabinetId: id, kind: 'bracket', host, count: 2, part });
  return id as Id;
}
const partNames = (p: Project) =>
  Object.values(p.model.cabinets).flatMap((c) => cabinetCustomParts(p.model, c).map((x) => x.type.name));

describe(`${P} 7: přenos`, () => {
  it(`${P} 7: schránka nese podnož i podpěru se šablonou do jiného projektu`, () => {
    const a = project(0);
    const at = { storeyId: a.storeyId, point: vec(3000, 0) };
    const basePart = { template: 'x-frame' };
    const [t] = a.run('cabinet.createTable', { ...at, width: 1800, depth: 800, height: 750, basePart });
    const ids = [shelfIn(a), t];
    const b = project(1);
    b.run('clipboard.paste', { package: pack(a, { ids }), storeyId: b.storeyId });
    expect(partNames(b).sort()).toEqual(['Ohýbaná konzole', 'Ohýbaná konzole', 'Rám X', 'Rám X']);
    expect(errors(b.model)).toEqual([]);
  });

  it(`${P} 7: položka Moje atypy nese šablonu a typ podpěry; typ skříně v knihovně projektu také`, () => {
    const a = project(0);
    const id = shelfIn(a);
    const r = a.query<{ package: { model: Model } }>('atypLibrary.pack', { id });
    expect(Object.values(r.package.model.itemTemplates).map((x) => x.name)).toEqual(['Ohýbaná konzole']);
    const [typeId] = a.run('cabinetType.save', { cabinetId: id, name: 'Police na konzolích' });
    a.run('cabinetType.place', { typeId, storeyId: a.storeyId, point: vec(3000, 0) });
    expect(partNames(a)).toHaveLength(4);
    a.run('selection.delete', { cabinetIds: Object.keys(a.model.cabinets) });
    const tpl = Object.keys(a.model.itemTemplates)[0];
    const gone = a.editor.execute('itemTemplate.delete', { id: tpl });
    expect(gone.ok ? '' : gone.error.message).toMatch(/Police na konzolích \(knihovna projektu\)/);
  });
});
