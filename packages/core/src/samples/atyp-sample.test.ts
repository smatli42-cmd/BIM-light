// Scéna atyp (STAV-nabytek 82): pohled A a řez B nemají čáry střechy přes celý výkres – průmět střechy
// za řezem se ořízne krajem čáry řezu (připomínka uživatele 2026-12-12, roof/projection.ts).
import { expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { drawSection } from '../section/draw.ts';
import { buildSample, findSample } from './index.ts';

it('připomínka uživatele 2026-12-12 (N2a): v pohledu A a řezu B atypu žádná čára střechy pod okapem', () => {
  const m = buildSample(findSample('atyp')!, sequentialIds());
  const c = Object.values(m.cabinets ?? {})[0]!;
  for (const sid of [c.drawing!.frontId!, c.drawing!.sectionId!]) {
    const ys = drawSection(m, sid)
      .primitives.filter(
        (p) => p.kind === 'line' && m.elements[p.source.elementId ?? '']?.ifcClass === 'IfcRoof',
      )
      .flatMap((p) => (p.kind === 'line' ? p.points.map((q) => q.y) : []));
    expect(ys.length).toBeGreaterThan(0);
    // Pokoj je pod střechou od nadezdívky (okap nad 2000 mm); dřív šly šikmé čáry až k 762 mm.
    expect(Math.min(...ys)).toBeGreaterThan(2000);
  }
});
