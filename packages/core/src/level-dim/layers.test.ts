import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { roofCross } from '../composition-tag/roof.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { levelTargetPick, levelTargets } from './targets.ts';
import { levelZ } from './value.ts';

/** Scéna střech: Řez A napříč valbovou střechou R1 (325 mm kolmo k rovině, sklon 35°). */
function scene() {
  const model = buildSample(findSample('strechy')!, sequentialIds());
  const editor = new Editor(model, { registry: createCoreRegistry(), newId: sequentialIds(9) });
  const s = Object.values(model.sections).find((x) => x.kind === 'section')!;
  const roofs = levelTargets(model, s.id).filter((t) => t.ref.kind === 'layer');
  const t0 = roofs.find((t) => t.ref.kind === 'layer' && t.ref.boundary === 0)!;
  const id = t0.ref.kind === 'layer' ? t0.ref.elementId : '';
  return { editor, s, id, t0, roofs };
}

describe('vzor uživatele 2026-11-30: výšková kóta na hranici vrstev skladby střechy', () => {
  it('vzor uživatele / horní líc skladby střechy: výška v místě kóty = líc krytiny z řezu (šikmá rovina)', () => {
    const { editor, s, id, t0 } = scene();
    const m = editor.model;
    const u = t0.u0 + 1500;
    const c = roofCross(m, s, id, u)!;
    const top = levelZ(m, { kind: 'layer', elementId: id, boundary: 0 }, { s, u })!;
    expect(top).toBeCloseTo(c.bottom.y + c.thickness / c.normal.y, 0);
    // Bez místa na výkrese (šikmá střecha) hodnotu nejde určit.
    expect(levelZ(m, { kind: 'layer', elementId: id, boundary: 0 })).toBeNull();
    const n = Math.max(
      ...levelTargets(m, s.id).flatMap((t) =>
        t.ref.kind === 'layer' && t.ref.elementId === id ? [t.ref.boundary] : [],
      ),
    );
    expect(levelZ(m, { kind: 'layer', elementId: id, boundary: n }, { s, u })).toBeCloseTo(c.bottom.y, 0);
  });

  it('vzor uživatele / přichycení: hranice vrstev střechy jdou chytit v místě kurzoru, klik do skladby = bližší líc', () => {
    const { editor, s, t0 } = scene();
    const u = t0.u0 + 1500;
    const z = t0.zAt!(u)!;
    const hit = levelTargetPick(levelTargets(editor.model, s.id), u, z + 5, 30);
    expect(hit?.ref).toEqual(t0.ref);
    const inside = levelTargetPick(levelTargets(editor.model, s.id), u, z - 60, 1);
    expect(inside?.ref).toEqual(t0.ref);
  });

  it('vzor uživatele / příkaz: kóta šipkou na horním líci střechy v řezu ukazuje znaménko a 3 místa', () => {
    const { editor, s, t0 } = scene();
    const u = t0.u0 + 1500;
    const r = editor.execute('levelDim.create', { sectionId: s.id, ref: t0.ref, at: u, marker: 'arrow' });
    expect(r.ok).toBe(true);
    const q = editor.query('levelDim.list', { sectionId: s.id });
    const list = (q.ok ? q.data : []) as { id: string; text: string; marker: string }[];
    const d = list.find((x) => r.ok && x.id === r.created[0]);
    expect(d?.marker).toBe('arrow');
    expect(d?.text).toMatch(/^\+\d+,\d{3}$/);
  });

  it('revize 2026-12-24 RD-51: se střechou zanikne i kóta na hranici vrstev, Zpět vrátí obojí', () => {
    const { editor, s, id, t0 } = scene();
    const before = editor.model;
    const at = t0.u0 + 1500;
    const made = editor.execute('levelDim.create', { sectionId: s.id, ref: t0.ref, at });
    const dim = made.ok ? (made.created[0] ?? '') : '';
    expect(editor.model.levelDims[dim]).toBeDefined();
    expect(editor.execute('selection.delete', { roofIds: [id] }).ok).toBe(true);
    expect(editor.model.levelDims[dim]).toBeUndefined();
    expect(checkIntegrity(editor.model)).toEqual([]);
    editor.undo();
    expect(editor.model.levelDims[dim]).toBeDefined();
    editor.undo();
    expect(editor.model).toBe(before);
  });
});
