// Pořadí vrstev stěn vikýře (docs/STAV.md „Vrstvy stěny vikýře“, 2026-12-23): první vrstva typu je uvnitř
// jako u každé stěny v programu, poslední venku. Měří se poloha vrstev proti středu vikýře (čelo i bočnice).
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import { createEmptyProject } from '../model/create.ts';
import type { Model } from '../model/types.ts';
import { dormerSample, dormerTypeCut } from '../type-cut/index.ts';
import { wallSection } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import { stationAt } from '../opening/along.ts';
import { pathLength, type Vec2 } from '../geometry/index.ts';
import { dormerElements } from './generate.ts';

const P = 'STAV / vrstvy stěny vikýře';

function setup() {
  const newId = sequentialIds();
  const e = new Editor(createEmptyProject(newId), { registry: createCoreRegistry(), newId });
  const run = (name: string, p: Record<string, unknown>) => {
    const r = e.execute(name, p);
    if (!r.ok) throw new Error(r.error.message);
    return r.created ?? [];
  };
  const [roofId = ''] = run('roof.create', {
    storeyId: Object.keys(e.model.storeys)[0],
    typeId: Object.values(e.model.roofTypes).find((t) => t.mark === 'R1')?.id,
    rect: { a: { x: 0, y: 0 }, b: { x: 10000, y: 8000 } },
    shape: 'gable',
    slope: 45,
    refOffset: 800,
  });
  const [id = ''] = run('dormer.create', { roofId, edge: 0, along: 5000, eaveDistance: 600, width: 3000 });
  return { e, run, id, typeId: e.model.dormers[id]?.settings.typeId ?? '' };
}

/** Bod uvnitř vikýře: za čelem v jeho ose. */
const INSIDE: Vec2 = { x: 5000, y: 1500 };

/** Materiály vrstev stěny zevnitř ven podle skutečné polohy v půdorysu. */
function insideOut(m: Model, w: Wall): string[] {
  const st = stationAt(w.path, pathLength(w.path) / 2);
  const toIn = (INSIDE.x - st.point.x) * st.normal.x + (INSIDE.y - st.point.y) * st.normal.y > 0 ? 1 : -1;
  return wallSection(m, w)
    .layers.map((l) => ({
      at: ((l.from + l.to) / 2) * toIn,
      name: m.materials[l.layer.materialId]?.name ?? '',
    }))
    .sort((a, b) => b.at - a.at)
    .map((l) => l.name);
}

const walls = (m: Model, id: string) =>
  dormerElements(m, id)
    .filter((x): x is Wall => x.category === 'wall')
    .map((w) => ({ key: w.generator?.key, w }));

describe(P, () => {
  it(`${P}: obvodová stěna z knihovny má v čele i bočnicích izolaci venku a stejný obrys jako dřív`, () => {
    const { e, run, id, typeId } = setup();
    const wall = Object.values(e.model.wallTypes).find((t) => t.name === 'Obvodová zateplená 465')?.id;
    run('dormerType.update', { typeId, frontWallTypeId: wall, cheekWallTypeId: wall });
    const list = walls(e.model, id);
    expect(list.map((x) => x.key).sort()).toEqual(['cheekA', 'cheekB', 'front']);
    for (const { key, w } of list) {
      const names = insideOut(e.model, w);
      expect([key, names[0], names.at(-1)]).toEqual([key, 'Omítka', 'Tepelná izolace EPS']);
      // Vnější líc zůstává na referenční čáře.
      const faces = wallSection(e.model, w).faces;
      expect(Math.min(Math.abs(faces.ref), Math.abs(faces.opp))).toBeCloseTo(0, 6);
      expect(Math.abs(faces.opp)).toBeCloseTo(0, 6);
    }
  });

  it(`${P}: rámová stěna vikýře má sádrokarton uvnitř a omítku venku`, () => {
    const { e, id } = setup();
    for (const { w } of walls(e.model, id)) {
      const names = insideOut(e.model, w);
      expect([names[0], names.at(-1)]).toEqual(['Sádrokarton', 'Omítka']);
    }
  });

  it(`${P}: okno v čele se otvírá dovnitř vikýře`, () => {
    const { e, id } = setup();
    const front = walls(e.model, id).find((x) => x.key === 'front')?.w as Wall;
    const sides = Object.values(e.model.openings).flatMap((o) =>
      o.hostId === front.id && o.fill ? [o.fill.openSide] : [],
    );
    // Vnitřní líc = referenční strana typu, jako u ostatních obvodových stěn.
    expect(sides).toEqual(['ref']);
  });

  it(`${P}: řez v Editoru typů kreslí omítku rámové stěny venku (před ostatními vrstvami čela)`, () => {
    const { e, typeId } = setup();
    const t = e.model.dormerTypes[typeId];
    if (!t) throw new Error('chybí typ');
    const cut = dormerTypeCut(dormerSample(e.model, t), -300, 4200);
    const xs = new Map<number, number>();
    for (const p of cut.front) {
      if (p.layer === null) continue;
      // Poloha vrstvy u paty čela: v nadpraží vnitřní povrch pokračuje ostěním až k rámu okna (O1).
      const points = p.shapes.flatMap((s) => s.outer);
      const foot = Math.min(...points.map((q) => q.y));
      const x = Math.min(...points.filter((q) => q.y < foot + 1).map((q) => q.x));
      xs.set(p.layer, Math.min(x, xs.get(p.layer) ?? Infinity));
    }
    const layers = e.model.wallTypes[t.frontWallTypeId]?.bands[0]?.layers ?? [];
    const names = [...xs]
      .sort((a, b) => a[1] - b[1])
      .map(([i]) => e.model.materials[layers[i]?.materialId ?? '']?.name);
    expect([names[0], names.at(-1)]).toEqual(['Omítka', 'Sádrokarton']);
  });
});
