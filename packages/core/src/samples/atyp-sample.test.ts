// Průmět střechy za řezem se ořízne krajem čáry řezu (připomínka uživatele 2026-12-12, roof/projection.ts): pohled na
// skříň a řez vedle ní v podkroví (scéna atyp) nemají čáry střechy přes celý výkres.
import { expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { drawSection } from '../section/draw.ts';
import { sceneEditor } from '../testing/scene-editor.ts';

it('připomínka uživatele 2026-12-12 (N2a): v pohledu na skříň a v řezu vedle ní žádná čára střechy pod okapem', () => {
  const { editor, run } = sceneEditor('atyp');
  const c = Object.values(editor.model.cabinets)[0]!;
  const { x, y } = c.position;
  const range = { bottom: -300, top: 3100 };
  const [front] = run('section.create', {
    ...{ kind: 'section', points: [vec(x - 600, y - 900), vec(x + 1420, y - 900)], direction: 'left' },
    ...{ depth: 1780, range },
  });
  const [cut] = run('section.create', {
    ...{ kind: 'section', points: [vec(x + 410, y + 880), vec(x + 410, y - 600)], direction: 'left' },
    ...{ depth: 710, range },
  });
  for (const sid of [front!, cut!]) {
    const ys = drawSection(editor.model, sid)
      .primitives.filter(
        (p) => p.kind === 'line' && editor.model.elements[p.source.elementId ?? '']?.ifcClass === 'IfcRoof',
      )
      .flatMap((p) => (p.kind === 'line' ? p.points.map((q) => q.y) : []));
    expect(ys.length).toBeGreaterThan(0);
    // Pokoj je pod střechou od nadezdívky (okap nad 2000 mm); dřív šly šikmé čáry až k 762 mm.
    expect(Math.min(...ys)).toBeGreaterThan(2000);
  }
});
