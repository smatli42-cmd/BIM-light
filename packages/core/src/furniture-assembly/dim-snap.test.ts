// Přichycení bodu nástroje Kóta (připomínka uživatele k A5d 4: „mnou vytvořené kóty se k ničemu nepřichytávají“).
import { describe, expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';
import { assemblyView } from './assembly-view.ts';
import { assemblyDimSnap } from './dim-snap.ts';

const N = 'připomínka A5d 4 (přichycení kóty)';

describe(`${N}: bod se přichytí k rohům skříněk, koncům dílů a hranám`, () => {
  const f = fixture();
  const cab = (x: number) =>
    f.run('cabinet.create', {
      storeyId: f.storeyId,
      point: { x, y: 20000 },
      width: 600,
      height: 820,
      depth: 560,
      plinth: 100,
    })[0]!;
  const [aid] = f.run('assembly.create', { memberIds: [cab(0), cab(600)] });
  const [plinth] = f.run('assembly.addSharedPart', { assemblyId: aid!, kind: 'plinth' });
  f.run('assembly.updateSharedPart', { id: plinth!, endOffset: -200 });
  const a = () => f.model.furnitureAssemblies[aid!]!;
  const box = (id: string) => assemblyView(f.model, a()).pieces.find((q) => q.id === id)!.box;

  it(`${N}: kousek vedle konce soklu v čele → přesně konec soklu s popiskem`, () => {
    const b = box(plinth!);
    const s = assemblyDimSnap(f.model, a(), 'front', { x: b.x1 + 15, y: b.z0 + 12 }, 40);
    expect(s.at).toEqual({ x: b.x1, y: b.z0 });
    expect(s.label).toBe('konec – Sokl');
  });

  it(`${N}: čelní hrana konce soklu mimo roh je taky „konec“ (kóta k ní hýbe koncem)`, () => {
    const b = box(plinth!);
    const s = assemblyDimSnap(f.model, a(), 'front', { x: b.x1 + 8, y: (b.z0 + b.z1) / 2 }, 20);
    expect(s.at).toEqual({ x: b.x1, y: (b.z0 + b.z1) / 2 });
    expect(s.label).toBe('konec – Sokl');
  });

  it(`${N}: roh skříňky v půdorysu`, () => {
    const c = assemblyView(f.model, a()).pieces.find((q) => !q.shared)!;
    const s = assemblyDimSnap(f.model, a(), 'plan', { x: c.box.x1 - 10, y: c.box.y1 + 8 }, 40);
    expect(s.at).toEqual({ x: c.box.x1, y: c.box.y1 });
    expect(s.label).toMatch(/^roh – /);
  });

  it(`${N}: bod na hraně skříňky mimo roh (nejbližší), Alt = bez přichycení, daleko = bez přichycení`, () => {
    const c = assemblyView(f.model, a()).pieces.find((q) => !q.shared)!;
    const mid = (c.box.z0 + c.box.z1) / 2;
    const s = assemblyDimSnap(f.model, a(), 'front', { x: c.box.x0 + 9, y: mid }, 40);
    expect(s.at).toEqual({ x: c.box.x0, y: mid });
    expect(s.label).toMatch(/^hrana – /);
    expect(assemblyDimSnap(f.model, a(), 'front', { x: c.box.x0 + 9, y: mid }, 40, true).label).toBeNull();
    expect(assemblyDimSnap(f.model, a(), 'front', { x: -500, y: -500 }, 40).label).toBeNull();
  });
});
