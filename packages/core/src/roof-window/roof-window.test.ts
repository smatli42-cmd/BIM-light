// Střešní okno – jádro (návrh střešních oken 3.1, 3.2; E1): vložení do roviny, výška spodní hrany, ukotvení,
// otvor kolmo k rovině s ostěním (nahoře vodorovně, dole svisle), výměny v krovu, pole mezi krokvemi.
import { LINING_GAP } from './lining-default.ts';
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import { createEmptyProject } from '../model/create.ts';
import { insidePolygons } from '../covering/clip-line.ts';
import { roofCut } from '../roof/section.ts';
import { sectionFrame, toFrame } from '../section/frame.ts';
import { roofSolidsCut } from '../roof/solids.ts';
import { findRoof } from '../roof/queries.ts';
import { roofHoleRims } from '../roof/hole-rims.ts';
import { bodyRim, roofOpeningBody } from './body.ts';
import { roofPoint, roofWindowFrame } from './frame.ts';
import { onRoofWindowLabel } from './plan.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { SlabOpening } from '../slab-opening/types.ts';
import { drawSlabOpenings } from '../slab-opening/draw-view.ts';
import { drawView } from '../view/draw-view.ts';
import type { View } from '../view/types.ts';

const N = 'navrh-stresni-okna 3.2';

function scene(slope = 45) {
  const newId = sequentialIds();
  const ed = new Editor(createEmptyProject(newId, 'Test'), { registry: createCoreRegistry(), newId });
  const storeyId = Object.keys(ed.model.storeys)[0] as string;
  const run = <T>(name: string, p: unknown): T => {
    const r = ed.execute(name, p);
    if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
    return r.created as T;
  };
  const typeId = Object.values(ed.model.roofTypes).find((t) => t.name.startsWith('Šikmá'))?.id;
  const [roofId] = run<string[]>('roof.create', {
    storeyId,
    ...(typeId ? { typeId } : {}),
    rect: { a: { x: 0, y: 0 }, b: { x: 10000, y: 8000 } },
    shape: 'gable',
    slope,
    refOffset: 800,
  });
  return { ed, run, storeyId, roofId: roofId as string };
}

const win = (ed: Editor, id: string) => ed.model.slabOpenings[id] as SlabOpening;

describe(`střešní okno – ${N}`, () => {
  it(`${N} / okno 78/118 v bodě: rovina pod bodem, spodní hrana 1000 nad podlažím, obrys v půdorysu`, () => {
    const { ed, run, roofId } = scene();
    const [id] = run<string[]>('roofWindow.place', {
      point: { x: 5000, y: 2000 },
      template: 'stresni-kyvne-78x118',
    });
    const o = win(ed, id as string);
    expect(o.hostIds).toEqual([roofId]);
    expect(o.roofPlace?.edge).toBe(0);
    expect(o.roofPlace?.width).toBe(830);
    expect(o.roofPlace?.s).toBeCloseTo(5000, 0);
    const f = roofWindowFrame(ed.model, o);
    if (!f || !o.roofPlace) throw new Error('rám');
    // Spodní hrana rámu (spára nad otvorem) ve spodním líci rámu = 1000 nad podlažím (elevace 0).
    expect(roofPoint(f, 0, o.roofPlace.t + f.joint, f.w0).z).toBeCloseTo(1000, 3);
    expect(o.outline).toHaveLength(4);
  });

  it('fronta-nalezu-2 / DP-14: popis střešního okna se kreslí nad stěnami (výplň zdi ho nepřekryje)', () => {
    const { ed, run, storeyId } = scene();
    const wallTypeId = Object.keys(ed.model.wallTypes)[0];
    run('wall.create', {
      storeyId,
      typeId: wallTypeId,
      path: { kind: 'line', start: { x: 0, y: 200 }, end: { x: 9000, y: 200 } },
    });
    const [id] = run<string[]>('roofWindow.place', {
      point: { x: 5000, y: 2000 },
      template: 'stresni-kyvne-78x118',
    });
    const viewId = Object.values(ed.model.views).find((v) => v.storeyId === storeyId)?.id ?? '';
    const ps = drawView(ed.model, viewId).primitives;
    const wall = ps.map((p) => ed.model.elements[p.source.elementId ?? '']?.category).lastIndexOf('wall');
    const text = ps.findIndex((p) => p.kind === 'text' && p.source.elementId === id);
    expect(wall).toBeGreaterThanOrEqual(0);
    expect(text).toBeGreaterThan(wall);
  });

  it('fronta-nalezu-2 / DP-14: popis střešního okna jde posunout a vrátit, myš ho najde na novém místě', () => {
    const { ed, run } = scene();
    const [id = ''] = run<string[]>('roofWindow.place', {
      point: { x: 5000, y: 2000 },
      template: 'stresni-kyvne-78x118',
    });
    const view = Object.values(ed.model.views)[0] as View;
    const label = () =>
      drawSlabOpenings(ed.model, view).flatMap((p) => (p.kind === 'text' ? [p.at] : []))[0] as Vec2;
    const old = label();
    run('opening.setTagOffset', { openingIds: [id], offset: { x: 700, y: -400 } });
    expect(label().x).toBeCloseTo(old.x + 700, 6);
    expect(label().y).toBeCloseTo(old.y - 400, 6);
    expect(onRoofWindowLabel(ed.model, win(ed, id), view.scale, label(), 1)).toBe(true);
    expect(onRoofWindowLabel(ed.model, win(ed, id), view.scale, old, 1)).toBe(false);
    run('opening.setTagOffset', { openingIds: [id], offset: null });
    expect(label()).toEqual(old);
  });

  it(`${N} / ukotvení výška: změna sklonu drží spodní hranu, poloha po spádnici se posune`, () => {
    const { ed, run, roofId } = scene(45);
    const [id] = run<string[]>('roofWindow.place', {
      point: { x: 5000, y: 2000 },
      template: 'stresni-kyvne-78x118',
    });
    const t45 = win(ed, id as string).roofPlace?.t ?? 0;
    const roof = findRoof(ed.model, roofId);
    run('roof.setEdge', { roofId, indices: [0], slope: 35 });
    expect(roof).toBeDefined();
    const o = win(ed, id as string);
    expect(o.roofPlace?.sill).toBe(1000);
    expect(o.roofPlace?.t).not.toBeCloseTo(t45, 0);
  });

  it(`${N} / ostění: nahoře vodorovně, dole svisle, boky kolmo – otvor ve spodním líci je delší po spádnici`, () => {
    const { ed, run } = scene(45);
    const [id] = run<string[]>('roofWindow.place', {
      point: { x: 5000, y: 2000 },
      template: 'stresni-kyvne-78x118',
    });
    // Obložení + odstup 1 mm tlusté jako spára: řez skladbou pod rámem leží přesně v hranách stavebního
    // otvoru (Rozhodl Code 49 – jinak je řez za vnějším lícem obložení, test v lining.test.ts).
    const typeId = win(ed, id as string).fill?.typeId;
    run('windowType.update', { typeId, roof: { lining: { thickness: 25 - LINING_GAP } } });
    const b = roofOpeningBody(ed.model, win(ed, id as string));
    if (!b) throw new Error('těleso');
    const low = bodyRim(b, b.frame.offsets[0] ?? 0);
    const top = bodyRim(b, b.frame.offsets.at(-1) ?? 0);
    if (!low || !top) throw new Error('okraje');
    // Horní hrana ostění ve spodním líci leží ve výšce horní hrany otvoru ve spodním líci rámu (vodorovně).
    const hiEdge = roofPoint(b.frame, b.place.s, b.place.t + b.place.height, b.frame.w0);
    expect(low[2]?.z).toBeCloseTo(hiEdge.z, 3);
    // Dolní hrana svisle pod dolní hranou otvoru (stejná vodorovná vzdálenost od okapu).
    const loEdge = roofPoint(b.frame, b.place.s, b.place.t, b.frame.w0);
    const h = (q: { x: number; y: number }) => q.y; // okap hrany 0 leží v ose x, rovina stoupá k +y
    expect(h(low[0] as { x: number; y: number })).toBeCloseTo(h(loEdge), 3);
    // Šířka (boky kolmo) stejná nahoře i dole.
    const w = (r: typeof low) => Math.hypot((r[1]?.x ?? 0) - (r[0]?.x ?? 0), (r[1]?.y ?? 0) - (r[0]?.y ?? 0));
    expect(w(low)).toBeCloseTo(w(top), 3);
    expect(roofHoleRims(ed.model, must(findRoof(ed.model, b.frame.roof.id)))).toHaveLength(1);
  });

  it(`${N} / vrstvy střechy mají v místě okna díru (objem ubyde)`, () => {
    const { ed, run, roofId } = scene(45);
    const roof = must(findRoof(ed.model, roofId));
    const before = roofSolidsCut(ed.model, roof).length;
    run('roofWindow.place', { point: { x: 5000, y: 2000 }, template: 'stresni-kyvne-78x118' });
    expect(roofSolidsCut(ed.model, must(findRoof(ed.model, roofId))).length).toBeGreaterThan(before);
  });

  it('fronta-nalezu-2 / SO-1: vrstva, kterou prochází spodní líc rámu, má pod ním ostění a nad ním hranol, i u dalšího okna v rovině', () => {
    const { ed, run, roofId } = scene(45);
    const place = (x: number) =>
      run<string[]>('roofWindow.place', { point: { x, y: 2000 }, template: 'stresni-kyvne-78x118' })[0] ?? '';
    const windows = [2500, 5000, 7500].map((x) => ({ x, id: place(x) }));
    for (const { x, id } of windows) {
      const b = roofOpeningBody(ed.model, win(ed, id));
      if (!b) throw new Error('těleso');
      const { frame: f } = b;
      const layer = f.offsets.findIndex((w, i) => w < f.w0 - 1 && (f.offsets[i + 1] ?? 0) > f.w0 + 1);
      expect(layer, 'latě: spodní líc rámu je uvnitř vrstvy').toBeGreaterThanOrEqual(0);
      const points = [
        { x, y: 0 },
        { x, y: 8000 },
      ];
      const cut = sectionFrame({ points, direction: 'left', depth: null });
      const shapes = roofCut(ed.model, must(findRoof(ed.model, roofId)), cut, null)
        .filter((p) => p.layer === layer)
        .flatMap((p) => p.shapes);
      // Bod 3 mm pod horní hranou stavebního otvoru: nad spodním lícem rámu otvor, těsně pod ním skladba dojde
      // pod rám až k obložení (ostění je o spáru blíž, Rozhodl Code 49).
      const inLayer = (w: number) => {
        const q = roofPoint(f, x, b.place.t + b.place.height - 3, w);
        return insidePolygons({ x: toFrame(cut, q).u, y: q.z }, shapes);
      };
      const [lo, hi] = [f.offsets[layer] ?? 0, f.offsets[layer + 1] ?? 0];
      for (const w of [f.w0 + 2, (f.w0 + hi) / 2, hi - 1])
        expect(inLayer(w), `${x} nad rámem ${w}`).toBe(false);
      expect(inLayer(f.w0 - 2), `${x} pod rámem`).toBe(true);
      expect(inLayer(Math.max(lo + 1, f.w0 - 3)), `${x} pod rámem`).toBe(true);
    }
  });
});

describe(`střešní okno v půdorysu – navrh-stresni-okna 3.3, Rozhodl Code 6`, () => {
  it('navrh-stresni-okna 3.3 / půdorys podkroví: průmět rámu dvojčerchovaně, úhlopříčky tence, popis O01 / 78/118 / SH 1000', () => {
    const { ed, run, storeyId } = scene(45);
    run('roofWindow.place', { point: { x: 5000, y: 2000 }, template: 'stresni-kyvne-78x118' });
    const view = Object.values(ed.model.views).find((v) => (v as View).storeyId === storeyId) as View;
    const prims = drawSlabOpenings(ed.model, view).filter((p) => p.source?.role === 'střešní okno');
    const lines = prims.filter((p) => p.kind === 'line');
    const texts = prims.flatMap((p) => (p.kind === 'text' ? [p.text] : []));
    expect(lines).toHaveLength(3);
    const [frame, diag] = lines as [
      Extract<(typeof lines)[number], { kind: 'line' }>,
      Extract<(typeof lines)[number], { kind: 'line' }>,
    ];
    expect(frame.stroke.lineType).toBe('dash-double-dot-fine');
    // Značka otevírání (úhlopříčky) není konstrukce nad řezem: jemná čárkovaná jako otevírání oken ve stěně
    // (připomínka uživatele 2026-12-12); obrys rámu zůstává dvojčerchovaný.
    expect(diag.stroke.lineType).toBe('dashed-fine');
    expect(diag.stroke.pen).toBeLessThan(frame.stroke.pen);
    expect(texts).toEqual(['O01', '78/118', 'SH 1000']);
  });
});

describe(`střešní okno a krov – ${N}, rozhodnutí prvky stavby 15 (výměny)`, () => {
  const beams = (ed: Editor) =>
    Object.values(ed.model.elements).filter((e) => e.category === 'beam') as unknown as { role?: string }[];

  it(`${N} / okno přes krokev: krov udělá výměny`, () => {
    const { ed, run, roofId } = scene(45);
    run('roofFrame.create', { roofId, spacing: 900 });
    const before = beams(ed).length;
    run('roofWindow.place', { point: { x: 5000, y: 2000 }, template: 'stresni-kyvne-114x118' });
    expect(beams(ed).length).toBeGreaterThan(before);
  });

  it(`${N} / do pole mezi krokve: střed okna v polovině pole, když se vejde`, () => {
    const { ed, run, roofId } = scene(45);
    run('roofFrame.create', { roofId, spacing: 1100 });
    const [id] = run<string[]>('roofWindow.place', {
      point: { x: 5050, y: 2000 },
      template: 'stresni-kyvne-78x118',
      fitRafters: true,
    });
    const s = win(ed, id as string).roofPlace?.s ?? 0;
    // Krokve rovnoměrně mezi rohy: pole kolem 5050 má střed jinde než 5050.
    expect(Math.abs(s - 5050)).toBeGreaterThan(1);
    const r = ed.execute('roofWindow.fitRafters', { id });
    expect(r.ok).toBe(true);
    expect(win(ed, id as string).roofPlace?.s).toBeCloseTo(s, 6);
  });
});

function must<T>(v: T | undefined): T {
  if (v === undefined) throw new Error('chybí');
  return v;
}
