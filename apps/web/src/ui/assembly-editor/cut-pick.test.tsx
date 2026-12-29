// Výběr kusu pro řez v editoru sestavy (revize 29. 12. 2026).
import type { Id } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { asmRig } from '../../testing/asm-rig.tsx';
import { byId, installDom, must } from '../../testing/tiny-dom.ts';

installDom();
const { CutPick } = await import('./AssemblyEditorWindowView.tsx');
const N = 'STAV-nabytek A5';

describe(`${N}: řez kusem`, () => {
  it(`${N}: kusy jsou v nabídce zleva doprava jako v kresbě, i když je levý vložený až nakonec`, () => {
    const r = asmRig(CutPick as never);
    // Pořadí členů v datech se od pořadí v řadě liší (kus vložený dodatečně je v datech poslední).
    const [first = '', ...rest] = r.a().memberIds;
    const m = r.s.model;
    const model = {
      ...m,
      furnitureAssemblies: { ...m.furnitureAssemblies, [r.id]: { ...r.a(), memberIds: [...rest, first] } },
    };
    Object.defineProperty(r.s, 'model', { get: () => model });
    r.draw();
    const options = byId(r.root, 'asm-cut-piece').childNodes;
    // Nezávisle na funkci pořadí: spodní řada podle polohy x, stejně jako ji kreslí čelo.
    const x = (id: unknown) => must(m.cabinets[id as Id]).position.x;
    const lower = options.map((o) => o.value ?? o.getAttribute('value')).slice(0, r.lower.length);
    expect(lower).toEqual([...r.lower].sort((p, q) => x(p) - x(q)));
    expect(lower[0]).toBe(first);
    // Stejné skříňky mají stejné označení, v nabídce je rozliší pořadí (revize 2026-12-29).
    const labels = options.map((o) => o.childNodes[0]?.data);
    expect(labels[0]).toBe(`${r.a().mark}.1 (1. kus)`);
    expect(new Set(labels).size).toBe(labels.length);
  });
});
