// AI scénář: řezy – dál (STAV Další krok 1, 2026-12-07) jen JSON voláními nástrojů: plné praporky ve stylu,
// výškové kóty terénu v řezu z kót terénu u nároží a Řez A jako rovina 3D řezu – stejný výsledek jako
// tlačítka v záhlaví okna řezu a rozbalovač Řez v 3D okně.
import { describe, expect, it } from 'vitest';
import { itemRow, must, room, start } from './scenario-helpers.ts';

interface Level {
  ref: { kind: string; which?: string };
  text: string;
}
interface Section {
  id: string;
  name: string;
  styleId: string;
  cutPlane3d: unknown;
}

describe('AI scénář: řezy – terén, plné praporky, řez ve 3D', () => {
  it('STAV Další krok / řezy: kóty terénu z půdorysu do řezu, plné praporky stylu a Řez A ve 3D', () => {
    const c = start();
    room(c);
    // Kóty terénu u zadních nároží (vnější líc stěn 300 mm za vnitřním).
    for (const [x, ut] of [
      [-300, -150],
      [6300, -250],
    ] as const)
      c.ai.call('planLevelDim.create', {
        storeyId: c.storeyId,
        point: { x, y: 4300 },
        marker: 'circle',
        rt: ut - 200,
        ut,
      });
    const [cut] = c.ai.call<string[]>('section.create', {
      start: { x: -3000, y: 2000 },
      end: { x: 9000, y: 2000 },
      direction: 'left',
    });
    expect(c.ai.call<string[]>('levelDim.terrain', { sectionId: cut, which: 'ut' })).toHaveLength(2);
    const levels = c.ai.call<Level[]>('levelDim.list', { sectionId: cut });
    expect(levels.map((l) => l.text).sort()).toEqual(['UT=-0,150', 'UT=-0,250']);

    const sec = must(c.ai.call<Section[]>('section.list').find((s) => s.id === cut));
    const filled = { options: { filled: true } };
    c.ai.call('display.setItems', { styleId: sec.styleId, items: { 'levelDim.mark': filled } });
    expect(itemRow(c, { viewId: must(cut) }, 'levelDim.mark').options.filled?.value).toBe(true);

    const view3d = must(c.ai.call<{ id: string }[]>('view3d.list')[0]).id;
    c.ai.call('view3d.cutBySection', { viewId: view3d, sectionId: cut });
    const v = must(c.ai.call<{ cutPlane: unknown; cutSectionId: string }[]>('view3d.list')[0]);
    expect(v).toMatchObject({ cutSectionId: cut, cutPlane: sec.cutPlane3d });
  });
});
