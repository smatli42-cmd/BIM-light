// Okno Situace a výkres situace bez prohlížeče, etapa S2 (docs/navrh-situace.md kap. 8): tabulka pozemků, pohled otočený
// podle domu a nápověda nad výkresem.
import { buildSample, findSample, sequentialIds, siteNumbers, type View } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Controller } from '../../interaction/controller.ts';
import { SiteSurface } from '../../interaction/site/surface.ts';
import { parcelAt } from '../../interaction/site/tool.ts';
import { Viewport } from '../../canvas/viewport.ts';
import { Session } from '../../session/session.ts';
import { pickedParcel, pickParcel, siteSheetHint, sheetSiteView, siteUi } from '../../session/site-ui.ts';
import { openInActive } from '../../session/windows.ts';
import { closePlotTable, openPlotTable } from './plot-table.tsx';

function open(preset: string) {
  const s = new Session(buildSample(findSample('situace-vykresy')!, sequentialIds()));
  const id = Object.values(s.model.views).find((v) => v.sitePlan?.preset === preset)!.id;
  openInActive(s, id);
  const vp = new Viewport();
  vp.resize(1000, 700);
  const surface = new SiteSurface(s, id, vp, () => undefined);
  surface.zoomTo(false);
  return { s, vp, surface, view: () => s.model.views[id] as View };
}
const plots = (s: Session) => Object.values(s.model.schedules).filter((d) => d.source === 'plots');

describe('navrh-situace S2: tabulka pozemků v okně', () => {
  it('navrh-situace S2 4: tabulka použije výkaz projektu, chybějící založí a nabídku ve spodní liště změní', () => {
    const { s, surface, view } = open('c3');
    expect(plots(s)).toHaveLength(1);
    openPlotTable(s, view());
    expect(plots(s)).toHaveLength(1);
    expect(siteUi(s).tableOf).toBe(view().id);
    expect(surface.tool.hint()).toBe('Tabulku vložíš na výkres jako každý výkaz.');
    closePlotTable(s);
    s.run('schedule.delete', { scheduleId: plots(s)[0]!.id });
    openPlotTable(s, view());
    expect(plots(s)).toMatchObject([
      { name: 'Pozemky', fields: ['relation', 'number', 'area', 'land', 'effect'] },
    ]);
  });
});

describe('navrh-situace 6.7: pohled otočený podle domu', () => {
  it('klik vybere tutéž parcelu a tažené číslo zůstane pod myší i v otočeném pohledu', () => {
    const { s, vp, surface, view } = open('c3');
    const size = () => (view().crop!.max.x - view().crop!.min.x) / 1000;
    const before = size();
    s.run('situace.setFrame', { viewId: view().id, up: 'house' });
    expect(size()).toBeCloseTo(before, 0);
    surface.zoomTo(false);
    const number = () => siteNumbers(s.model, view()).shown.find((n) => n.parcel.number === '2281/99')!;
    const n = number();
    expect(parcelAt(s, view(), n.origin)?.number).toBe('2281/99');
    const mouse = new Controller(s, surface);
    const at = (p: { x: number; y: number }) => {
      const q = vp.toScreen(p);
      return { x: q.x, y: q.y, button: 0, shift: false, ctrl: false, alt: false };
    };
    pickParcel(s, null);
    const to = { x: n.at.x + 5000, y: n.at.y - 3000 };
    mouse.down(at(n.at));
    mouse.move(at(to));
    mouse.up(at(to));
    expect(pickedParcel(s)?.number).toBe('2281/99');
    expect(number().at.x).toBeCloseTo(to.x, -2);
    expect(number().at.y).toBeCloseTo(to.y, -2);
  });
});

describe('navrh-situace 6.7: výkres situace', () => {
  it('info box výkresu pozná pohled Situace a spodní lišta ukáže nápovědu výkresu', () => {
    const { s, view } = open('c2');
    const sheet = Object.values(s.model.sheets).find((x) => x.number === 'C.2')!;
    expect(sheetSiteView(s.model, sheet)?.id).toBe(view().id);
    expect(siteSheetHint(s.model, sheet)).toMatch(/ve vektorech, tiskne se ostře/);
    s.run('site.removeBackdrop', { backdropId: 'cadastre' });
    expect(siteSheetHint(s.model, sheet)).not.toMatch(/vektorech/);
    expect(siteSheetHint(s.model, null)).toBeNull();
  });
});
