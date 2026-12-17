// Atyp A3c (navrh-atyp-nabytek-2, A3 bod 5): styly čel – položka knihovny projektu přiřazená dvířkům
// i čelům zásuvek; rámové čelo (pokos / tupý spoj s čepem, výplň deska / sklo / lamely), celoskleněné.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { checkIntegrity } from '../integrity/check.ts';
import { materialUsage } from '../material/usage.ts';
import { cabinetPartsQuery } from '../queries/cabinet-parts.ts';
import { fixture } from '../testing/fixture.ts';
import { cabinetFittings } from './handles.ts';
import { cabinetMaterialIds } from './materials.ts';
import { cabinetParts } from './parts.ts';
import { cabinetSolids } from './solids.ts';
import type { Cabinet } from './types.ts';

const P = 'navrh-atyp-nabytek-2 / A3 5';

/** Skříň 600 × 1000 × 400 s jedněmi dvířky (jako prosklená dvířka E4c). */
function door() {
  const f = fixture();
  const [cid] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    width: 600,
    height: 1000,
    depth: 400,
  });
  const id = cid as string;
  f.run('cabinet.setSpace', { cabinetId: id, path: [], front: 'door', hinge: 'left' });
  const c = () => f.model.cabinets[id] as Cabinet;
  const d = () => c().boards.find((b) => b.role === 'door')!;
  const style = (p: Record<string, unknown>) => f.run('frontStyle.create', p)[0] as string;
  const assign = (styleId: string | null, path: number[] = []) =>
    f.run('cabinet.setFrontStyle', { cabinetId: id, path, styleId });
  const rows = () => cabinetParts(f.model, c());
  return { f, id, c, d, style, assign, rows };
}

describe(`${P} (A3c) – výpis dílců`, () => {
  it(`${P}: Rámová – dub (vlys 60, pokos, výplň deska 6) → 2 × svislý, 2 × vodorovný a výplň s rozměry`, () => {
    const x = door();
    x.assign(x.style({ template: 'ramove-dub' }));
    const d = x.d();
    const r = x.rows();
    expect(r.find((p) => p.name === 'vlys svislý')).toMatchObject({ length: d.width, width: 60, count: 2 });
    expect(r.find((p) => p.name === 'vlys vodorovný')).toMatchObject({
      length: d.length,
      width: 60,
      count: 2,
    });
    expect(r.find((p) => p.name === 'vlys svislý')!.note).toContain('pokos 45°');
    expect(r.find((p) => p.name === 'výplň deska')).toMatchObject({
      length: d.length - 120 + 16,
      width: d.width - 120 + 16,
      thickness: 6,
      material: 'MDF dýha dub',
      count: 1,
    });
    expect(r.find((p) => p.name === 'vlys svislý')!.material).toBe('Dub masiv');
    expect(r.some((p) => p.role === 'door' && p.name === 'dvířka')).toBe(false);
  });

  it(`${P}: tupý spoj na čep – vodorovný vlys mezi svislými + 2 × čep, poznámka „čep 10“`, () => {
    const x = door();
    x.assign(x.style({ template: 'ramove-cep' }));
    const rail = x.rows().find((p) => p.name === 'vlys vodorovný')!;
    expect(rail).toMatchObject({ length: x.d().length - 140 + 20, width: 70, count: 2 });
    expect(rail.note).toContain('čep 10');
  });

  it(`${P}: výplň lamely – svislé lamely rozložené do světlosti, výplň sklo – sklo podle druhu`, () => {
    const x = door();
    const s = x.style({ template: 'ramove-lamely' });
    x.assign(s);
    const open = x.d().length - 120;
    const n = Math.floor((open + 10) / 40);
    expect(x.rows().find((p) => p.name === 'lamela výplně')).toMatchObject({ width: 30, count: n });
    x.f.run('frontStyle.update', { styleId: s, infill: 'glass', glass: 'satin' });
    expect(x.rows().find((p) => p.role === 'glass')).toMatchObject({ name: 'sklo satinato', thickness: 4 });
  });

  it(`${P}: dnešní prosklená dvířka = rámový styl s výplní sklo – stejný výpis i tělesa`, () => {
    const a = door();
    a.f.run('cabinet.setGlazing', {
      cabinetId: a.id,
      path: [],
      kind: 'frame',
      stile: 70,
      rail: 90,
      glass: 'satin',
    });
    const b = door();
    const s = b.style({
      kind: 'frame',
      stile: 70,
      rail: 90,
      joint: 'butt',
      tenon: 0,
      infill: 'glass',
      glass: 'satin',
    });
    b.assign(s);
    const strip = (r: ReturnType<typeof a.rows>) => r.map(({ materialId: _m, ...x }) => x);
    expect(strip(b.rows())).toEqual(strip(a.rows()));
    const faces = (x: typeof a) =>
      cabinetSolids(x.f.model, x.c())
        .filter((p) => p.boardId === x.d().id)
        .map((p) => p.faces);
    expect(faces(b)).toEqual(faces(a));
    // Prosklení a styl se navzájem nahrazují.
    expect(b.c().spaces).not.toHaveProperty('glazing');
    b.f.run('cabinet.setGlazing', { cabinetId: b.id, path: [], kind: 'frame' });
    expect(b.c().spaces).not.toHaveProperty('styleId');
  });
});

describe(`${P} (A3c) – knihovna a přiřazení`, () => {
  it(`${P}: styl sdílený dvířky a čely zásuvek – úprava stylu změní všechny; smazat jde až nepoužitý`, () => {
    const x = door();
    x.f.run('cabinet.splitSpace', { cabinetId: x.id, path: [], dir: 'rows', count: 2 });
    x.f.run('cabinet.setSpace', { cabinetId: x.id, path: [0], front: 'drawers', drawers: 2 });
    x.f.run('cabinet.setSpace', { cabinetId: x.id, path: [1], front: 'door', hinge: 'left' });
    const s = x.style({ template: 'ramove-dub' });
    x.assign(s, [0]);
    x.assign(s, [1]);
    const count = () =>
      x
        .rows()
        .filter((p) => p.name === 'vlys svislý')
        .reduce((n, p) => n + p.count, 0);
    expect(count()).toBe(2 * 3); // dvířka + 2 čela zásuvek
    x.f.run('frontStyle.update', { styleId: s, stile: 50 });
    expect(
      x
        .rows()
        .filter((p) => p.name === 'vlys svislý')
        .every((p) => p.width === 50),
    ).toBe(true);
    expect(() => x.f.run('frontStyle.delete', { styleId: s })).toThrow(/nejde smazat/);
    x.assign(null, [0]);
    x.assign(null, [1]);
    x.f.run('frontStyle.delete', { styleId: s });
    expect(x.f.model.frontStyles).toEqual({});
  });

  it(`${P}: styl je kopie s odkazem na knihovnu; vlysy, které se nevejdou, příkaz odmítne`, () => {
    const x = door();
    const s = x.style({ template: 'ramove-dub' });
    expect(x.f.model.frontStyles[s]).toMatchObject({
      name: 'Rámová – dub',
      source: { libraryId: 'bim-light-styly-cel', itemId: 'ramove-dub' },
    });
    const s2 = x.style({ template: 'ramove-dub' });
    expect(x.f.model.frontStyles[s2]?.name).toBe('Rámová – dub (2)');
    x.assign(s);
    expect(() => x.f.run('frontStyle.update', { styleId: s, stile: 300 })).toThrow(/nevejdou/);
    expect(checkIntegrity(x.f.model)).toEqual([]);
  });

  it(`${P}: typ skříně se stylem – celistvost hlídá styleId v těle typu, úprava stylu hlídá i čela typu`, () => {
    const x = door();
    const s = x.style({ template: 'ramove-dub' });
    x.assign(s);
    const [t] = x.f.run('cabinetType.save', { cabinetId: x.id, name: 'Dvířka dub' });
    x.assign(null);
    expect(() => x.f.run('frontStyle.update', { styleId: s, stile: 295 })).toThrow(/typu Dvířka dub/);
    const broken = { ...x.f.model, frontStyles: {} };
    const issues = checkIntegrity(broken).filter((i) => i.field.startsWith('body.'));
    expect(issues.map((i) => i.id)).toEqual([t]);
  });

  it(`${P}: 3D – pokosové vlysy jako 4 hranoly + výplň; materiály stylu v materiálech skříně`, () => {
    const x = door();
    x.assign(x.style({ template: 'ramove-dub' }));
    const solids = cabinetSolids(x.f.model, x.c()).filter((p) => p.boardId === x.d().id);
    expect(solids).toHaveLength(5);
    const oak = Object.values(x.f.model.materials).find((m) => m.name === 'Dub masiv')!.id;
    expect(solids.filter((p) => p.materialId === oak)).toHaveLength(4);
    expect(cabinetMaterialIds(x.c(), x.f.model)).toContain(oak);
  });

  it(`${P}: celoskleněné čelo – jedno sklo, závěsy na sklo v kování`, () => {
    const x = door();
    x.assign(x.style({ template: 'celosklenene' }));
    expect(x.rows().find((p) => p.role === 'glass')).toMatchObject({
      name: 'dvířka celoskleněná, sklo čiré',
      thickness: 6,
    });
    expect(cabinetFittings(x.c(), x.f.model).find((r) => r.kind === 'glassHinge')?.count).toBe(3);
  });

  it(`${P}: dotaz cabinet.parts (kování) a použití materiálu počítají se stylem`, () => {
    const x = door();
    x.assign(x.style({ template: 'celosklenene' }));
    const q = cabinetPartsQuery.run(x.f.model, { cabinetId: x.id }) as {
      fittings: { kind: string }[];
    }[];
    expect(q[0]!.fittings.map((r) => r.kind)).toContain('glassHinge');
    const y = door();
    y.assign(y.style({ template: 'ramove-dub' }));
    const oak = Object.values(y.f.model.materials).find((m) => m.name === 'Dub masiv')!.id;
    expect(materialUsage(y.f.model, oak).elements).toBe(1);
  });
});
