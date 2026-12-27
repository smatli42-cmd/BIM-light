// Ohýbaná deska a lamely – hranice (navrh-atyp-a3d kap. 4, 7; nálezy kontroly rozdílu A3d): Hotovo v Editoru 2D
// bez změny nechá vazbu na obrys, počet lamel má horní mez.
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { vec } from '../geometry/index.ts';
import { createGlobalId, sequentialIds } from '../ids/index.ts';
import { drawSection } from '../section/draw.ts';
import { drawCabinetEditorView } from './editor-view.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { drawView } from '../view/draw-view.ts';
import { fixture } from '../testing/fixture.ts';
import type { Cabinet } from './types.ts';

const P = 'navrh-atyp-a3d 7';

function desk() {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    ...{ width: 2000, height: 750, depth: 600, plinth: 0, shelves: 0, doors: 0 },
  });
  const cid = id as string;
  const c = () => f.model.cabinets[cid] as Cabinet;
  const top = [...c().boards].filter((b) => b.orientation === 'flat').sort((a, b) => b.z - a.z)[0]!;
  f.run('cabinet.addBentBoard', {
    cabinetId: cid,
    follow: { boardId: top.id, from: 0, to: 0, offset: 25 },
    ...{ z: 140, height: 585, thickness: 18, name: 'čelo' },
  });
  return { f, cid, c, top: top.id };
}

/** Obrys desky 2000 × 600 se sraženým předním levým rohem: hrany 0 levá, 1 sražení, 2 přední, 3 pravá, 4 zadní. */
const chamfered = {
  points: [vec(0, 600), vec(0, 100), vec(100, 0), vec(2000, 0), vec(2000, 600)],
  bulges: [0, 0, 0, 0, 0],
};

describe(`${P} – hranice A3d`, () => {
  it(`${P} bod 3: Hotovo v Editoru 2D bez úpravy dráhy nechá vazbu na obrys desky`, () => {
    const { f, cid, c } = desk();
    f.run('cabinet.editBentPath', { cabinetId: cid, id: 'o1' });
    f.run('cabinet.applyBentPath', { cabinetId: cid, id: 'o1' });
    expect(c().bentBoards![0]!.follow).toBeDefined();
  });

  it(`${P} bod 6: nesmyslná rozteč nebo počet lamel se odmítne (žádné desetitisíce těles)`, () => {
    const { f, cid, c } = desk();
    const host = { kind: 'bent', id: 'o1' };
    const tiny = f.editor.execute('cabinet.addSlats', {
      cabinetId: cid,
      host,
      layout: { kind: 'pitch', value: 0.1 },
    });
    expect(tiny.ok).toBe(false);
    const many = f.editor.execute('cabinet.addSlats', {
      cabinetId: cid,
      host,
      layout: { kind: 'count', value: 1e6 },
    });
    expect(many.ok).toBe(false);
    expect(c().slatClads).toBeUndefined();
  });
});

describe(`${P} bod 3 / fronta nálezů A3d-1: vazba na hrany obrysu po změně obrysu`, () => {
  it(`${P} bod 3: sražení rohu desky posune pořadí hran – čelo zůstane na přední hraně`, () => {
    const { f, cid, c, top } = desk();
    f.run('cabinet.setBoardOutline', { cabinetId: cid, boardId: top, contour: chamfered });
    const b = c().bentBoards![0]!;
    expect(b.follow).toMatchObject({ from: 2, to: 2 });
    const xs = b.path.map((q) => Math.round(q.x));
    // přední hrana po sražení rohu: 1 900 (bez sražených 100 mm)
    expect(Math.max(...xs) - Math.min(...xs)).toBe(1900);
  });

  it(`${P} bod 3: zmizí-li sledovaná hrana, čelo zůstane na místě jako pevná dráha a příkaz to ohlásí`, () => {
    const { f, cid, c, top } = desk();
    f.run('cabinet.setBoardOutline', { cabinetId: cid, boardId: top, contour: chamfered });
    f.run('cabinet.setBentBoard', {
      cabinetId: cid,
      id: 'o1',
      follow: { boardId: top, from: 1, to: 1, offset: 0 },
    });
    const before = c().bentBoards![0]!.path;
    const r = f.editor.execute('cabinet.setBoardOutline', { cabinetId: cid, boardId: top, contour: null });
    expect(r.ok && r.notes).toEqual([
      'Ohýbaná deska čelo už nesleduje obrys dílce (sledovaná hrana zmizela) – dráha zůstala na místě',
    ]);
    const b = c().bentBoards![0]!;
    expect(b.follow).toBeUndefined();
    expect(b.path).toEqual(before);
  });
});

describe('navrh-atyp-a3d 5 / připomínka uživatele 2026-12-17: lamely v půdorysu', () => {
  const m = buildSample(findSample('a3d')!, sequentialIds());
  const v = Object.values(m.views).find((x) => x.storeyId)!;
  const roles = (styleName: string) => {
    const st = Object.values(m.display.styles).find((x) => x.name === styleName)!;
    const d = drawView({ ...m, views: { ...m.views, [v.id]: { ...v, styleId: st.id } } }, v.id);
    return d.primitives.map((p) => p.source.role ?? '').filter((r) => r.startsWith('lamely'));
  };

  it('navrh-atyp-a3d 5: Studie (dílce jednotlivě) kreslí každou lamelu a podklad, jako dílce skříně', () => {
    const r = roles('Studie');
    expect(r.filter((x) => x === 'lamely l1')).toHaveLength(103);
    expect(r).toContain('lamely l1:podklad');
  });

  it('navrh-atyp-a3d 5: Projekt (skříň obrysem) kreslí obklad obalem s čarou líce lamel', () => {
    expect(roles('Projekt')).toEqual(['lamely l1']);
  });
});

describe('navrh-atyp-a3d 5: zakryté hrany lamel a ohýbané desky v pohledu', () => {
  const zakryte = (prims: readonly Primitive[], id: string) =>
    prims.filter((p) => p.source.elementId === id && /^skrytý dílec (bent|slat):/.test(p.source.role ?? ''));

  it('navrh-atyp-a3d 5: v pohledu domu na čelo jsou zakryté hrany lamel a desky čárkovaně, v editoru kusu ne (výkres kusu 27. 12. 2026 / 2)', () => {
    const app = new Editor(buildSample(findSample('a3d')!, sequentialIds()), {
      registry: createCoreRegistry(),
      newId: createGlobalId,
    });
    const id = Object.keys(app.model.cabinets ?? {})[0]!;
    const res = app.execute('section.create', {
      start: vec(0, 250),
      end: vec(4000, 250),
      direction: 'left',
      kind: 'elevation',
    });
    const sid = (res.ok && res.created?.[0]) as string;
    expect(zakryte(drawCabinetEditorView(app.model, id, 'front').primitives, id)).toEqual([]);
    const hidden = zakryte(drawSection(app.model, sid).primitives, id);
    expect(hidden.map((p) => /^skrytý dílec (bent|slat)/.exec(p.source.role ?? '')?.[1])).toEqual(
      expect.arrayContaining(['bent', 'slat']),
    );
    for (const h of hidden) if (h.kind === 'line') expect(h.stroke.lineType).not.toBe('solid');
  });
});
