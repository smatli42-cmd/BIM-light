// Scéna KOV (docs/STAV-p2b.md, pokyn uživatele 2026-12-19): tři vlastní madla ze šablon na lince; každé čelo
// nese madlo své šablony a model je celistvý.
import { describe, expect, it } from 'vitest';
import { cabinetHandles } from '../cabinet/handles.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from './index.ts';

describe('STAV-p2b KOV: scéna vlastních madel', () => {
  it('STAV-p2b / KOV 8: třmen, profil a knopek na třech skříňkách, každé madlo s tělesy šablony', () => {
    const m = buildSample(findSample('vlastni-madla')!, sequentialIds());
    const names = Object.values(m.itemTemplates)
      .map((t) => t.name)
      .sort();
    expect(names).toEqual(['Knopek válcový', 'Profil plochý', 'Třmen oblý']);
    const handles = Object.values(m.cabinets).flatMap((c) => cabinetHandles(c, m));
    expect(handles.length).toBeGreaterThanOrEqual(5);
    expect(handles.every((h) => (h.custom?.shape.boxes.length ?? 0) > 0)).toBe(true);
    expect(checkIntegrity(m)).toEqual([]);
  });
});
