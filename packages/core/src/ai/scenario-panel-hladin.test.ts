// AI scénář – panel Vrstvy, varianta A (docs/maketa-panel-hladin.md): co jde myší, jde jedním příkazem i přes AI –
// tažení přes sloupec, zámek více vrstev a vrácení jedné vrstvy (modrá tečka) v půdorysu, 3D, řezu i výkresu obkladu.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

const P = 'maketa-panel-hladin';

interface Node {
  id: string;
  key: string | null;
  mode: string;
  locked: boolean;
  source: string;
}

describe(`AI scénář: ${P} / hromadná změna, zámek a vrácení jedné vrstvy`, () => {
  it(`${P} / pravidla 4, 9, 11: „skryj okna, dveře a místnosti, zamkni stěny – a okna vrať podle stylu“`, () => {
    const c = start();
    const [view3dId] = c.ai.call<string[]>('view3d.create', { name: 'Kontrola' });
    const [sectionId] = c.ai.call<string[]>('section.create', {
      start: { x: 0, y: -1000 },
      end: { x: 0, y: 1000 },
    });
    room(c);
    const at = { storeyId: c.storeyId, point: { x: 2000, y: 1500 } };
    const [roomId] = c.ai.call<string[]>('room.create', { ...at, name: 'Koupelna' });
    const [elevationId] = c.ai.call<string[]>('roomElevation.create', { roomId });
    const windows = [
      { viewId: c.viewId, tool: 'view.setLayerStates', param: { viewId: c.viewId } },
      { viewId: must(view3dId), tool: 'view3d.setLayerStates', param: { viewId: view3dId } },
      { viewId: must(sectionId), tool: 'section.setLayerStates', param: { sectionId } },
      {
        viewId: must(elevationId),
        tool: 'roomElevation.setLayerStates',
        param: { roomElevationId: elevationId },
      },
    ];
    for (const w of windows) {
      const node = (key: string) =>
        must(c.ai.call<Node[]>('layers.tree', { viewId: w.viewId }).find((n) => n.key === key));
      c.ai.call(w.tool, {
        ...w.param,
        states: {
          [node('windows').id]: { mode: 'hidden' },
          [node('doors').id]: { mode: 'hidden' },
          [node('rooms').id]: { mode: 'hidden' },
          [node('walls').id]: { locked: true },
        },
      });
      expect(node('windows')).toMatchObject({ mode: 'hidden', source: 'view' });
      expect(node('walls')).toMatchObject({ locked: true, source: 'view' });
      c.ai.call(w.tool, { ...w.param, states: { [node('windows').id]: null } });
      expect(node('windows').mode).toBe('normal');
      expect(node('windows').source).not.toBe('view');
      expect(node('doors')).toMatchObject({ mode: 'hidden', source: 'view' });
    }
  });
});
