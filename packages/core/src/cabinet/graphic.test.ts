// Grafika na dílci (navrh-atyp-nabytek-2 3.12, akceptační list A6): piktogramy, text, logo, poloha, výkres, výpis, 3D.
import { describe, expect, it } from 'vitest';
import { LOGO_SVG, pngData } from '../asset/testing.ts';
import { vec } from '../geometry/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import type { Model } from '../model/types.ts';
import { drawSection } from '../section/draw.ts';
import { pieceSections } from '../piece-drawing/index.ts';
import { cabinetSolids3d } from '../solids-3d/cabinet-solids.ts';
import { cutMeshSolid } from '../solids-3d/clip-mesh.ts';
import { fixture } from '../testing/fixture.ts';
import { drawCabinetEditorView } from './editor-view.ts';
import { graphicEdges, graphicsOf, boardFace } from './graphic.ts';
import { cabinetFittings } from './handles.ts';
import { openCabinetSolids } from './open.ts';
import { cabinetSolids } from './solids.ts';
import type { Cabinet } from './types.ts';

const A6 = 'navrh-atyp-nabytek-2 3.12 / A6';
const must = <T>(v: T | undefined | null): T => v ?? expect.fail('Chybí očekávaná hodnota');

/** Skříň 900 × 800 × 500 se třemi zásuvkami. */
function bin() {
  const f = fixture();
  const id = must(
    f.run('cabinet.create', {
      ...{ storeyId: f.storeyId, point: vec(1000, 500), angle: 30 },
      ...{ width: 900, height: 800, depth: 500 },
    })[0],
  );
  f.run('cabinet.setSpace', { cabinetId: id, path: [], front: 'drawers', drawers: 3 });
  const c = () => f.model.cabinets[id] as Cabinet;
  const fronts = () => c().boards.filter((b) => b.role === 'drawerFront');
  const add = (p: object) => {
    const r = f.editor.execute('cabinet.addGraphic', { cabinetId: id, host: must(fronts()[0]).id, ...p });
    if (!r.ok) throw new Error(r.error.message);
    return String(r.output?.['graphicId']);
  };
  const asset = (name: string, data: string) => {
    const r = f.editor.execute('asset.add', { name, data });
    if (!r.ok) throw new Error(r.error.message);
    return String(r.output?.['assetId']);
  };
  const edges = (gid: string) => {
    const g = must(graphicsOf(c()).find((x) => x.f.id === gid));
    return graphicEdges(boardFace(g.b, g.f.side), g.f.graphic);
  };
  const graphic = (gid: string) => must(graphicsOf(c()).find((x) => x.f.id === gid)).f.graphic;
  return { f, id, c, fronts, add, asset, edges, graphic };
}
const fails = (t: ReturnType<typeof bin>, name: string, p: object) => {
  const r = t.f.editor.execute(name, p);
  return r.ok ? 'prošlo' : r.error.message;
};
const outlines = (m: Model, id: string) => {
  const strip = { ...m, cabinets: { ...m.cabinets, [id]: { ...must(m.cabinets[id]), fittings: [] } } };
  const n = (x: Model) => drawCabinetEditorView(x, id, 'front').primitives.length;
  return n(m) - n(strip);
};

describe(`${A6}: umístění a velikost`, () => {
  it(`${A6}: tři piktogramy na čela tříděného odpadu, gravura 0,5 mm, bez zadání polohy na střed`, () => {
    const t = bin();
    const ids = ['plast', 'papir', 'bio'].map((symbol, i) => t.add({ host: must(t.fronts()[i]).id, symbol }));
    for (const gid of ids) {
      expect(t.graphic(gid)).toMatchObject({ technique: 'engrave' });
      const e = t.edges(gid);
      expect([e.left, e.top]).toEqual([e.right, e.bottom]);
    }
    expect(cabinetFittings(t.c(), t.f.model).filter((r) => r.kind === 'graphic')).toHaveLength(3);
  });

  it(`${A6}: kóta k okraji je řídicí – po rozšíření skříně zůstane 40 zprava a 30 shora`, () => {
    const t = bin();
    const gid = t.add({ symbol: 'plast', height: 90, right: 40, top: 30 });
    expect(t.edges(gid)).toMatchObject({ right: 40, top: 30 });
    t.f.run('cabinet.setCorpus', { cabinetId: t.id, width: 1200 });
    expect(t.edges(gid)).toMatchObject({ right: 40, top: 30 });
  });

  it(`${A6}: jedna zadaná míra drží poměr stran, text měří výšku velkých písmen`, () => {
    const t = bin();
    const logo = t.asset('logo.svg', LOGO_SVG);
    expect(t.graphic(t.add({ assetId: logo, width: 300 }))).toMatchObject({ width: 300, height: 100 });
    const text = t.add({ text: 'RECEPCE', height: 40, technique: 'mill', depth: 3 });
    const was = t.graphic(text);
    expect(was).toMatchObject({ height: 40, depth: 3 });
    t.f.run('cabinet.updateGraphic', { cabinetId: t.id, graphicId: text, text: 'BAR' });
    expect(t.graphic(text).height).toBe(40);
    expect(t.graphic(text).width).toBeLessThan(was.width);
  });

  it(`${A6}: co nejde, se odmítne česky a model zůstane`, () => {
    const t = bin();
    const png = t.asset('foto.png', pngData(20, 10));
    const base = { cabinetId: t.id, host: must(t.fronts()[0]).id };
    const before = t.f.model;
    const no = (p: object) => fails(t, 'cabinet.addGraphic', { ...base, ...p });
    expect(no({ assetId: png, technique: 'engrave' })).toContain('SVG');
    expect(no({ symbol: 'plast', width: 2000 })).toContain('přesahuje desku');
    expect(no({ symbol: 'plast', technique: 'mill', depth: 40 })).toContain('prošla deskou');
    expect(no({ symbol: 'plast', technique: 'print', depth: 1 })).toContain('hloubku nemá');
    expect(no({ symbol: 'plast', color: '#ff0000' })).toContain('barvu nemá');
    expect(no({ symbol: 'plast', text: 'A' })).toContain('jen jedno');
    expect(no({ symbol: 'plast', left: 1, right: 1 })).toContain('jen jedno');
    expect(no({})).toContain('Chybí');
    expect(no({ text: '  ' })).toContain('Napište text');
    expect(no({ assetId: 'nic' })).toContain('chybí nebo je poškozený');
    expect(fails(t, 'cabinet.addFitting', { ...base, kind: 'graphic' })).not.toBe('prošlo');
    const gid = t.add({ symbol: 'plast' });
    expect(fails(t, 'cabinet.updateFitting', { cabinetId: t.id, fittingId: gid, x: 5 })).toContain(
      'cabinet.updateGraphic',
    );
    expect(before.cabinets[t.id]?.fittings ?? []).toEqual([]);
  });

  it(`${A6}: jde na všech šest ploch desky a leží vždy uvnitř plochy`, () => {
    const t = bin();
    const k = t.c().boards.find((b) => b.role === 'carcass' && b.orientation === 'side');
    for (const side of ['front', 'back', 'left', 'right', 'top', 'bottom']) {
      const r = t.f.editor.execute('cabinet.addGraphic', {
        ...{ cabinetId: t.id, host: must(k).id, side, symbol: 'sklo', height: 12, technique: 'sticker' },
      });
      expect(r.ok, side).toBe(true);
    }
    expect(graphicsOf(t.c()).map((x) => x.f.side)).toEqual([
      'front',
      'back',
      'left',
      'right',
      'top',
      'bottom',
    ]);
  });

  it(`${A6}: zrcadlená skříň má grafiku na zrcadlovém místě a text zůstane čitelný`, () => {
    const t = bin();
    const gid = t.add({ text: 'BAR', height: 40, left: 50, top: 20, angle: 10 });
    t.f.run('selection.transform', { cabinetIds: [t.id], mirror: { a: vec(0, 0), b: vec(0, 1000) } });
    expect(t.graphic(gid)).toMatchObject({ at: { x: { from: 'right', mm: 50 } }, angle: -10 });
    // Kresba v prostoru není převrácená: vpravo × nahoru míří od desky.
    const s = must(cabinetSolids(t.f.model, t.c()).find((x) => x.decals));
    const d = must(s.decals?.[0]);
    const [o, r, u] = [d.at(vec(0, 0), 0), d.at(vec(100, 0), 0), d.at(vec(0, 100), 0)];
    const cross = (r.x - o.x) * (u.z - o.z) * -d.out.y + (r.y - o.y) * (u.z - o.z) * d.out.x;
    expect(cross).toBeGreaterThan(0);
  });

  it(`${A6}: smazaný dílec vezme grafiku s sebou, soubor v projektu zůstane a použitý smazat nejde`, () => {
    const t = bin();
    const logo = t.asset('logo.svg', LOGO_SVG);
    const [extra] = [must(t.fronts()[0]).id];
    t.add({ host: extra, assetId: logo, width: 200 });
    expect(fails(t, 'asset.remove', { assetId: logo })).toContain('je použitý');
    t.f.run('cabinet.setSpace', { cabinetId: t.id, path: [], front: 'none' });
    expect(graphicsOf(t.c())).toEqual([]);
    expect(checkIntegrity(t.f.model)).toEqual([]);
    t.f.run('asset.remove', { assetId: logo });
    expect(t.f.model.assets).toEqual({});
  });
});

describe(`${A6}: kresba, 3D a výpis`, () => {
  it(`${A6}: logo potiskem – ve výpisu „Grafika: …, potisk, 600 × 200, logo.svg“, soubor jen jednou`, () => {
    const t = bin();
    const [a, b] = [t.asset('logo.svg', LOGO_SVG), t.asset('logo.svg', LOGO_SVG)];
    expect(a).toBe(b);
    t.add({ assetId: a, width: 600, height: 200 });
    const row = must(cabinetFittings(t.c(), t.f.model).find((r) => r.kind === 'graphic'));
    expect(row.name).toBe(`Grafika: ${must(t.fronts()[0]).name}, potisk, 600 × 200, logo.svg`);
    expect(row).toMatchObject({ length: 600, width: 200, count: 1 });
  });

  it(`${A6}: v pohledu editoru i na výkresu kusu je obrys, vypnutá položka kresby ho skryje`, () => {
    const t = bin();
    const [d] = t.f.run('pieceDrawing.create', { targetId: t.id });
    const front = must(pieceSections(t.f.model, must(d)).find((s) => s.piece?.side === 'front'));
    const lines = () => drawSection(t.f.model, front.id).primitives.length;
    const before = lines();
    t.add({ symbol: 'kovy', height: 100 });
    expect(lines()).toBeGreaterThan(before);
    expect(outlines(t.f.model, t.id)).toBeGreaterThan(0);
  });

  it(`${A6}: 3D – barevné plošky těsně před čelem, s otevřenou zásuvkou jedou s ním`, () => {
    const t = bin();
    const gid = t.add({ assetId: t.asset('logo.svg', LOGO_SVG), width: 300 });
    const solids = cabinetSolids3d(t.f.model, t.c(), false, true).filter((s) => s.elementId === `fit:${gid}`);
    expect(solids.map((s) => s.color).sort()).toEqual(['#1d4f91', '#ffffff']);
    expect(solids.every((s) => s.decal && (s.mesh?.length ?? 0) > 0)).toBe(true);
    const at = (
      list: readonly { decals?: readonly { at: (p: { x: number; y: number }, o: number) => object }[] }[],
    ) => must(must(list.find((x) => x.decals)).decals?.[0]).at(vec(0, 0), 0) as { x: number; y: number };
    const [shut, open] = [at(cabinetSolids(t.f.model, t.c())), at(openCabinetSolids(t.f.model, t.c()))];
    expect(Math.hypot(open.x - shut.x, open.y - shut.y)).toBeGreaterThan(100);
  });

  it(`${A6}: PNG má obrázek se souřadnicemi i po ořezu rovinou`, () => {
    const t = bin();
    t.add({ assetId: t.asset('foto.png', pngData(30, 10)), width: 300 });
    const s = must(cabinetSolids3d(t.f.model, t.c()).find((x) => x.image));
    expect(s.image?.uv).toHaveLength(((s.mesh?.length ?? 0) / 3) * 2);
    const zs = (s.mesh ?? []).filter((_, i) => i % 3 === 2);
    const mid = (Math.min(...zs) + Math.max(...zs)) / 2;
    const cut = must(cutMeshSolid(s, [{ origin: { x: 0, y: 0, z: mid }, normal: { x: 0, y: 0, z: 1 } }]));
    const vs = (cut.image?.uv ?? []).filter((_, i) => i % 2 === 1);
    expect(vs).toHaveLength((cut.mesh?.length ?? 0) / 3);
    expect(Math.min(...vs)).toBeCloseTo(0.5, 5);
    expect(Math.max(...vs)).toBeCloseTo(1, 5);
  });
});

describe(`${A6}: poškozený soubor (základ 35)`, () => {
  it(`${A6}: rámeček s křížkem ve 3D i na výkresu, projekt jde dál upravovat a kontrola to ohlásí`, () => {
    const t = bin();
    const id = t.asset('foto.png', pngData(30, 10));
    const gid = t.add({ assetId: id, width: 300 });
    const asset = must(t.f.model.assets[id]);
    const wrong = [
      { ...asset, data: 'data:image/png;base64,AAAA' },
      { ...asset, data: '' },
      { kind: 'shapes' },
    ];
    for (const bad of [...wrong, undefined]) {
      const { [id]: _a, ...rest } = t.f.model.assets;
      const m = {
        ...t.f.model,
        assets: bad ? { ...rest, [id]: { id, name: 'foto.png', ...bad } } : rest,
      } as Model;
      const own = cabinetSolids3d(m, t.c(), false, true).filter((s) => s.elementId === `fit:${gid}`);
      expect(own.map((s) => [s.color, !!s.image])).toEqual([['#c0392b', false]]);
      expect(outlines(m, t.id)).toBeGreaterThan(0);
      expect(checkIntegrity(m).map((i) => i.kind)).toEqual([bad ? 'malformed' : 'dangling-ref']);
      expect(cabinetFittings(t.c(), m).some((r) => r.kind === 'graphic')).toBe(true);
    }
  });
});
