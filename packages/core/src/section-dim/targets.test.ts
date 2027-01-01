// Kóta v řezu: co nástroj nabídne, to příkaz přijme (hlášení 2026-12-31: na hranici vrstev desky a střechy ukázal
// nástroj živou míru, ale kóta nevznikla a uživatel viděl technickou hlášku).
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import { levelTargets } from '../level-dim/index.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { layerDimTargets, sectionDimLevels, sideTargets, type SectionDimRef } from './index.ts';

const T = 'hlášení 2026-12-31 / kóta v řezu na vrstvách';
const registry = createCoreRegistry();

function sections(key: string) {
  const model = buildSample(findSample(key)!, sequentialIds());
  return { model, list: Object.values(model.sections).filter((s) => s.kind === 'section' && !s.piece) };
}

describe(T, () => {
  // Střecha s vrstvami; podkroví se stropem a deskami; terén se značkami RT / UT.
  it.each([
    ['strechy', 'layer'],
    ['dum-podkrovi', 'layer'],
    ['rezy', 'terrainMark'],
  ])(
    `${T}: každý nabídnutý cíl příkaz přijme, i v řetězu, a kóta jde posunout (ukázka %s)`,
    (key, skipped) => {
      const { model, list } = sections(key);
      expect(list.flatMap((s) => levelTargets(model, s.id)).some((t) => t.ref.kind === skipped)).toBe(true);
      for (const s of list.slice(0, 3))
        for (const targets of [sectionDimLevels(model, s.id), sideTargets(model, s)]) {
          const [a, b, ...chain] = targets.map((t): SectionDimRef => t.ref);
          if (!a || !b) continue;
          const e = new Editor(model, { registry, newId: sequentialIds(9) });
          const r = e.execute('sectionDim.create', { sectionId: s.id, a, b, chain, offset: 0 });
          expect(r).toMatchObject({ ok: true });
          const dimId = r.ok ? r.created[0] : '';
          expect(e.execute('sectionDim.update', { dimId, offset: 500 }).ok).toBe(true);
        }
    },
  );

  it(`${T}: horní a spodní líc desky nabízejí úrovně, vnitřní hranice cíle vrstev (sectionDim.layers)`, () => {
    const { model, list } = sections('dum-podkrovi');
    const s = list.find((x) => levelTargets(model, x.id).some((t) => t.ref.kind === 'layer'))!;
    const layer = levelTargets(model, s.id).find(
      (t) => t.ref.kind === 'layer' && model.elements[t.ref.elementId]?.category === 'slab',
    )!;
    const id = layer.ref.kind === 'layer' ? layer.ref.elementId : '';
    const own = sectionDimLevels(model, s.id).flatMap((t) =>
      'elementId' in t.ref && t.ref.elementId === id ? [t.ref] : [],
    );
    expect(own).toEqual(
      expect.arrayContaining([
        { kind: 'edge', elementId: id, edge: 'top' },
        { kind: 'edge', elementId: id, edge: 'bottom' },
      ]),
    );
    // Úrovně vrstvu dál nenabízejí, její čáru dává layer-lines.ts (koty v řezu 2027-01-01).
    expect(own.some((r) => r.kind === 'layer')).toBe(false);
    expect(layerDimTargets(model, s).some((t) => t.ref.elementId === id)).toBe(true);
  });
});
