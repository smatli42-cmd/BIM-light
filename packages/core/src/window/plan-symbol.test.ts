// Akceptační list „Značky oken“ (docs/STAV-okna-dvere.md, vzor uživatele 2026-12-10): příklady 1–6 a 8.
// Příklad 7 (šipky přehození) je v ai/scenario-windows.test.ts a v e2e okna-znacky.spec.ts.
import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { vec, type Vec2 } from '../geometry/index.ts';
import { insulationOverlapSetting } from '../opening/insulation-overlap.ts';
import { fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import { fillPlanSlice, profileOf } from './cut.ts';
import { bodyPoint, fillPlace, planPoint } from './place.ts';
import { sillOutlines } from './sill.ts';
import { windowPlanPreview } from './plan-preview.ts';
import { HANDLE_SIZE } from './plan-symbol.ts';
import { REVEAL_DEFAULTS } from './reveal.ts';
import { LINE_TYPE_LIBRARY } from '../line-type/library.ts';

const K = 'akceptační list Značky oken';

function setup(template: string, extra: Record<string, unknown> = {}) {
  const f = fixture();
  const w = f.line(vec(0, 0), vec(6000, 0));
  const [o, t] = f.run('window.place', { wallId: w, template, offset: 2000, openSide: 'ref', ...extra });
  const id = o as string;
  // Styl Projekt (střední podrobnost: křídla, parapety, klička).
  const projekt = Object.values(f.model.display.styles).find((x) => x.name === 'Projekt')!;
  f.run('view.setStyle', { viewId: f.viewId, styleId: projekt.id });
  const prims = () => drawView(f.model, f.viewId).primitives.filter((p) => p.source.elementId === id);
  const place = () => fillPlace(f.model, f.model.openings[id]!)!;
  return { f, id, typeId: t as string, prims, place };
}

const lines = (ps: readonly Primitive[], role: string) =>
  ps.flatMap((p) => (p.kind === 'line' && p.source.role === role ? [p] : []));
const roles = (ps: readonly Primitive[]) => new Set(ps.map((p) => p.source.role));
const near = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y) < 0.01;
const has = (pts: readonly Vec2[], q: Vec2) => pts.some((p) => near(p, q));

describe(`${K} (vzor uživatele 2026-12-10)`, () => {
  it(`${K} 1: neotvíravé okno – rám 50 × 50 u ostění, sklo v ose rámu, bez křídla, otevírání a kličky`, () => {
    const { prims, place } = setup('okno-pevne');
    const ps = prims();
    const r = roles(ps);
    for (const no of ['křídlo', 'otevírání', 'kování']) expect(r.has(no)).toBe(false);
    const p = place();
    const rim = lines(ps, 'rám').flatMap((l) => l.points);
    // Čtverec rámu u levého ostění: rohy (0, d0), (50, d0), (50, d0 + 50).
    for (const [x, v] of [
      [0, p.frameDepth],
      [50, p.frameDepth],
      [50, p.frameDepth + 50],
    ] as const)
      expect(has(rim, planPoint(p, x, v))).toBe(true);
    const glass = lines(ps, 'sklo')[0]!;
    expect(has(glass.points, planPoint(p, 50, p.frameDepth + 25))).toBe(true);
    // Vše tenkými čarami (pero pohledu, ne pero řezu).
    const pens = new Set(
      ps.filter((x) => x.kind === 'line').map((x) => (x.kind === 'line' ? x.stroke.pen : 0)),
    );
    expect(pens.size).toBe(1);
  });

  it(`${K} 2: jedno křídlo – „V“ čárkovaně od závěsu, klička u volné strany; zrcadlení je přehodí`, () => {
    const { f, id, prims, place } = setup('okno-1k');
    const swing = (ps: readonly Primitive[]) => lines(ps, 'otevírání')[0]!;
    const s = swing(prims());
    expect(s.stroke.lineType).not.toBe('solid');
    const p = place();
    const sv1 = p.frameDepth + 25 + 50;
    // Závěs vlevo (šablona): pod rámem o půl šířky rámu, na vnitřním líci křídla.
    expect(near(s.points[0]!, planPoint(p, 25, sv1))).toBe(true);
    expect(near(s.points.at(-1)!, planPoint(p, p.width - 25, sv1))).toBe(true);
    const handle = lines(prims(), 'kování')[0]!;
    const hx = Math.min(...handle.points.map((q) => Math.abs(q.x - planPoint(p, p.width - 50, sv1).x)));
    expect(hx).toBeCloseTo(HANDLE_SIZE.width / 2);
    f.run('opening.flipFill', { openingIds: [id], hand: true });
    expect(near(swing(prims()).points[0]!, planPoint(place(), p.width - 25, sv1))).toBe(true);
    // Po zrcadlení je závěs na druhé straně ve světě.
    expect(near(swing(prims()).points[0]!, s.points[0]!)).toBe(false);
  });

  it(`${K} 2 (připomínka uživatele 2026-12-10): kratší čára otevírání je oblouk se středem v závěsu`, () => {
    const { f, id, prims, place } = setup('okno-1k');
    const s = lines(prims(), 'otevírání')[0]!;
    const p = place();
    const sv1 = p.frameDepth + 75;
    const hinge = planPoint(p, 25, sv1);
    const r = Math.hypot(s.points[1]!.x - hinge.x, s.points[1]!.y - hinge.y);
    expect(r).toBeCloseTo(p.width - 50, 6);
    // Od otevřeného rohu zpět k zavřenému: víc bodů po kružnici se středem v závěsu, ne jedna úsečka.
    const arc = s.points.slice(1);
    expect(arc.length).toBeGreaterThan(4);
    for (const q of arc) expect(Math.hypot(q.x - hinge.x, q.y - hinge.y)).toBeCloseTo(r, 6);
    // Pravé otevírání (kontrola rozdílu): střed obloučku v závěsu vpravo, konec v zavřeném rohu vlevo.
    f.run('opening.flipFill', { openingIds: [id], hand: true });
    const q = place();
    const s2 = lines(prims(), 'otevírání')[0]!;
    const h2 = planPoint(q, q.width - 25, sv1);
    expect(near(s2.points[0]!, h2)).toBe(true);
    expect(near(s2.points.at(-1)!, planPoint(q, 25, sv1))).toBe(true);
    for (const pt of s2.points.slice(1)) expect(Math.hypot(pt.x - h2.x, pt.y - h2.y)).toBeCloseTo(r, 6);
  });

  it(`${K} 2 (připomínka uživatele 2026-12-10): otevírání má výchozí čáru drobnou čárkovanou, kratší než krátká`, () => {
    const { prims } = setup('okno-1k');
    const s = lines(prims(), 'otevírání')[0]!;
    expect(s.stroke.lineType).toBe('dashed-fine');
    const fine = LINE_TYPE_LIBRARY['dashed-fine'].pattern;
    expect(fine[0]!).toBeLessThan(LINE_TYPE_LIBRARY['dashed-short'].pattern[0]!);
  });

  it(`${K} 3: dvě křídla bez sloupku (štulp) se potkají v dělicí čáře, klička jen na aktivním křídle`, () => {
    const stulp = setup('okno-stulp');
    const ps = stulp.prims();
    expect(roles(ps).has('sloupek')).toBe(false);
    expect(lines(ps, 'kování')).toHaveLength(1);
    expect(lines(ps, 'otevírání')).toHaveLength(2);
    // Se sloupkem: sloupek v rovině rámu a klička na obou křídlech.
    const post = setup('okno-2k').prims();
    expect(lines(post, 'sloupek')).toHaveLength(1);
    expect(lines(post, 'kování')).toHaveLength(2);
  });

  it(`${K} 3: střed otevírání podle skutečných rozměrů – nesouměrný štulp`, () => {
    const { f, typeId, prims, place } = setup('okno-stulp');
    f.run('windowType.setSplit', { typeId, path: [], sizes: [500, null] });
    const p = place();
    const sv1 = p.frameDepth + 75;
    const ends = lines(prims(), 'otevírání').map((l) => l.points.at(-1)!);
    // Volné rohy obou křídel leží v dělicí čáře 500 mm od světlosti rámu (50 + 500), ne uprostřed.
    for (const e of ends) expect(near(e, planPoint(p, 550, sv1))).toBe(true);
  });

  it(`${K} 4: parapety – tenký obdélník od líce stěny o nastavitelný přesah`, () => {
    const { f, typeId, prims, place } = setup('okno-1k');
    f.run('windowType.update', { typeId, sills: { inner: { overhang: 40 }, outer: { overhang: 70 } } });
    const p = place();
    const inner = lines(prims(), 'vnitřní parapet')[0]!.points;
    const outer = lines(prims(), 'vnější parapet')[0]!.points;
    expect(has(inner, planPoint(p, -20, p.thickness))).toBe(true);
    expect(has(inner, planPoint(p, -20, p.thickness + 40))).toBe(true);
    expect(has(outer, planPoint(p, p.width + 20, 0))).toBe(true);
    expect(has(outer, planPoint(p, p.width + 20, -70))).toBe(true);
  });

  it(`${K} 4 (připomínka uživatele 2026-12-10): přesah parapetu do stran vnější a vnitřní zvlášť`, () => {
    const { f, typeId, prims, place } = setup('okno-1k');
    f.run('windowType.update', { typeId, sills: { inner: { side: 0 }, outer: { side: 60 } } });
    const p = place();
    const inner = lines(prims(), 'vnitřní parapet')[0]!.points;
    const outer = lines(prims(), 'vnější parapet')[0]!.points;
    // Vnitřní končí v ostění, vnější přesahuje 60 mm na každou stranu – v půdorysu i v obrysu pro 3D.
    expect(has(inner, planPoint(p, 0, p.thickness))).toBe(true);
    expect(has(inner, planPoint(p, p.width, p.thickness))).toBe(true);
    expect(has(outer, planPoint(p, -60, 0))).toBe(true);
    expect(has(outer, planPoint(p, p.width + 60, 0))).toBe(true);
    const ring = sillOutlines(p).find((s) => s.side === 'outer')!;
    expect(near(ring.back[0]!, bodyPoint(p, -60, p.frameDepth))).toBe(true);
  });

  it(`${K} 9 (připomínka uživatele 2026-12-10): přepnutí ostění na zalomené / šikmé bez rozměrů dá výchozí ozub a změní kresbu`, () => {
    const { f, typeId } = setup('okno-1k');
    const all = () => JSON.stringify(drawView(f.model, f.viewId).primitives);
    const preview = () => JSON.stringify(windowPlanPreview(f.model.windowTypes[typeId]!));
    const [plan0, prev0] = [all(), preview()];
    f.run('windowType.update', { typeId, reveals: { exterior: { kind: 'rebate' } } });
    expect(f.model.windowTypes[typeId]!.reveals.exterior).toMatchObject({
      kind: 'rebate',
      width: REVEAL_DEFAULTS.rebate.width,
      depth: REVEAL_DEFAULTS.rebate.depth,
    });
    expect(all()).not.toBe(plan0);
    expect(preview()).not.toBe(prev0);
    f.run('windowType.update', { typeId, reveals: { interior: { kind: 'splay' } } });
    expect(f.model.windowTypes[typeId]!.reveals.interior.width).toBe(REVEAL_DEFAULTS.splay.width);
    // Zalomené → šikmé (kontrola rozdílu): rozměry polodrážky se nepřenesou, platí výchozí šikmého.
    f.run('windowType.update', { typeId, reveals: { interior: { kind: 'rebate' } } });
    f.run('windowType.update', { typeId, reveals: { interior: { kind: 'splay' } } });
    expect(f.model.windowTypes[typeId]!.reveals.interior).toMatchObject(REVEAL_DEFAULTS.splay);
    // Zadané rozměry mají přednost a nula zůstane, když ji uživatel zadá výslovně.
    f.run('windowType.update', { typeId, reveals: { exterior: { kind: 'splay', width: 0 } } });
    expect(f.model.windowTypes[typeId]!.reveals.exterior.width).toBe(0);
  });

  it(`${K} 9 (připomínka uživatele 2026-12-10 „ostění stále nefunguje“): zalomené ostění sahá až k rámu i v zateplené stěně`, () => {
    const f = fixture();
    const w = f.line(vec(0, 0), vec(6000, 0), { typeId: f.type('Obvodová zateplená 465') });
    const [o, typeId] = f.run('window.place', {
      wallId: w,
      template: 'okno-1k',
      offset: 2000,
      openSide: 'ref',
    });
    const place = () => fillPlace(f.model, f.model.openings[o as string]!)!;
    const p0 = place();
    // Rám uprostřed zdiva – daleko od vnějšího líce zateplení.
    expect(p0.frameDepth).toBeGreaterThan(150);
    for (const side of ['exterior', 'interior'] as const) {
      f.run('windowType.update', { typeId, reveals: { [side]: { kind: 'rebate' } } });
      const p = place();
      const pr = profileOf(p);
      const d1 = p.frameDepth + p.type.frame.depth;
      // Těsně před rámem (vně) / za rámem (uvnitř) je otvor užší o ozub, u líce taky (hloubka 0 = celá).
      const atFrame = side === 'exterior' ? p.frameDepth - 1 : d1 + 1;
      const atFace = side === 'exterior' ? 1 : p.thickness - 1;
      expect(pr.delta(atFrame).left, side).toBe(-REVEAL_DEFAULTS.rebate.width);
      expect(pr.delta(atFace).left, side).toBe(-REVEAL_DEFAULTS.rebate.width);
    }
    // Hloubka ozubu = tloušťka ozubu před rámem: dál od rámu je ostění rovné.
    f.run('windowType.update', { typeId, reveals: { exterior: { depth: 65 } } });
    const p = place();
    expect(profileOf(p).delta(p.frameDepth - 30).left).toBe(-REVEAL_DEFAULTS.rebate.width);
    expect(profileOf(p).delta(p.frameDepth - 100).left).toBe(0);
  });

  it(`${K} 6: bezrámové okno – stěna vně i uvnitř přesahuje celý rám, zateplení se nepřetahuje`, () => {
    const { f, typeId, id } = setup('okno-1k');
    const o = () => f.model.openings[id]!;
    expect(fillPlanSlice(f.model, o(), 1400)).toBeNull();
    f.run('windowType.update', { typeId, frameless: true });
    const s = fillPlanSlice(f.model, o(), 1400)!;
    const at = (v: number) => s.poly.filter((q) => Math.abs(q.y - v) < 1e-6 || (v === 0 && q.y < 0));
    const xs = at(0).map((q) => q.x);
    expect(Math.min(...xs)).toBeCloseTo(50);
    expect(Math.max(...xs)).toBeCloseTo(s.place.width - 50);
    expect(insulationOverlapSetting(f.model, o())).toBe(0);
  });

  it(`${K} 8: náhled značky v editoru se mění s nastavením typu`, () => {
    const { f, typeId } = setup('okno-1k');
    const draw = () => {
      const r = windowPlanPreview(f.model.windowTypes[typeId]!);
      if (typeof r === 'string') throw new Error(r);
      return r.drawing.primitives;
    };
    const before = draw();
    expect(roles(before).has('otevírání')).toBe(true);
    expect(roles(before).has('popiska okna')).toBe(false);
    f.run('windowType.update', { typeId, frameless: true, sills: { inner: { on: false } } });
    const after = draw();
    expect(roles(after).has('vnitřní parapet')).toBe(false);
    expect(JSON.stringify(after)).not.toBe(JSON.stringify(before));
  });
});
