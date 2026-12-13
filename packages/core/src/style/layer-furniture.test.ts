// STAV-hladiny 18 (H1b, dodělávka po sloučení E4e): šedá a skrytí podkategorie Skříně na míru / Předměty
// zabere i bez šedé celé kategorie Nábytek; pracovní deska patří pod Skříně na míru.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { cabinetFacts } from '../cabinet/draw-view.ts';
import { itemFacts } from '../item/draw-view.ts';
import { fixture } from '../testing/fixture.ts';
import { worktopFacts } from '../worktop/draw-view.ts';
import { drawWorktops } from '../worktop/draw-view.ts';
import { resolveGraphics } from './graphics.ts';

const P = 'STAV-hladiny 18';

describe(`${P}: podkategorie nábytku v šedé`, () => {
  it(`${P}: šedá Skříně na míru zešedne skříň i pracovní desku; Skrytá schová desku`, () => {
    const f = fixture();
    const storeyId = f.model.views[f.viewId]!.storeyId;
    const [cab] = f.run('cabinet.create', {
      storeyId,
      point: vec(0, 0),
      width: 600,
      height: 870,
      depth: 560,
    }) as string[];
    const [wt] = f.run('worktop.create', { cabinetIds: [cab] }) as string[];
    const layer = (key: string) => Object.values(f.model.display.layers).find((l) => l.key === key)!.id;
    const view = () => f.model.views[f.viewId]!;
    const why = (facts: Parameters<typeof resolveGraphics>[2]) =>
      resolveGraphics(f.model.display, view(), facts).why.lineColor.source;
    f.run('view.setLayerState', { viewId: f.viewId, layerId: layer('furniture.cabinets'), mode: 'halftone' });
    expect(why(cabinetFacts(f.model.cabinets![cab!]!))).toContain('Skříně na míru – šedá');
    expect(why(worktopFacts(f.model.worktops![wt!]!))).toContain('Skříně na míru – šedá');
    f.run('view.setLayerState', { viewId: f.viewId, layerId: layer('furniture.items'), mode: 'halftone' });
    f.run('view.setLayerState', { viewId: f.viewId, layerId: layer('furniture.cabinets'), mode: 'hidden' });
    expect(drawWorktops(f.model, view())).toEqual([]);
    const fakeItem = {
      id: 'x',
      category: 'furniture',
      discipline: 'architecture',
      status: 'new',
      variant: { kind: 'main' },
      typeId: '',
    };
    expect(why(itemFacts(f.model, fakeItem as never))).toContain('Předměty – šedá');
  });
});
