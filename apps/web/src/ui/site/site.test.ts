// Okno Situace bez prohlížeče (docs/navrh-situace.md kap. 8, etapa S1).
import {
  buildSample,
  findSample,
  sequentialIds,
  SITE_ROLE,
  siteNumbers,
  viewBackdrops,
  type View,
} from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { runLiveCall } from '../../ai/live/live-runner.ts';
import { attachSite, SiteSurface } from '../../interaction/site/surface.ts';
import { Controller } from '../../interaction/controller.ts';
import { Viewport } from '../../canvas/viewport.ts';
import { viewDrawing } from '../../render/drawings.ts';
import { windowSite } from '../../session/section-windows.ts';
import { Session } from '../../session/session.ts';
import { pickedParcel } from '../../session/site-ui.ts';
import { openInActive } from '../../session/windows.ts';
import { newSite } from './open.ts';
import { moveBackdrop, setBackdrop } from './BackdropList.tsx';
import { empty } from './site-kit.ts';

/** Ukázka situace v okně 1000 × 700 px. */
function sample() {
  const s = new Session(buildSample(findSample('situace')!, sequentialIds()));
  const v = Object.values(s.model.views).find((x) => x.kind === 'site') as View;
  openInActive(s, v.id);
  const vp = new Viewport();
  vp.resize(1000, 700);
  const surface = new SiteSurface(s, v.id, vp, () => undefined);
  surface.zoomTo(false);
  const mouse = new Controller(s, surface);
  const at = (p: { x: number; y: number }) => {
    const q = vp.toScreen(p);
    return { x: q.x, y: q.y, button: 0, shift: false, ctrl: false, alt: false };
  };
  const view = () => s.model.views[v.id] as View;
  const number = (n: string) => siteNumbers(s.model, view()).shown.find((x) => x.parcel.number === n)!;
  return { s, view, surface, mouse, at, number };
}

describe('navrh-situace S1: okno Situace', () => {
  it('navrh-situace S1 1: Nová situace otevře vlastní okno a půdorys pod ním zůstane', () => {
    const { s, view } = empty();
    expect(view()).toMatchObject({ kind: 'site', name: 'Situace', scale: 200 });
    expect(s.view.kind).toBeUndefined();
    openInActive(s, s.view.id);
    expect(windowSite(s, s.active)).toBeNull();
  });

  it('základy 20: výběr z půdorysu se do situace nepřenese, Delete a šipky stavbu nezmění', () => {
    const { s, view, mouse } = sample();
    openInActive(s, s.view.id);
    const wall = Object.values(s.model.elements).find((x) => x.category === 'wall')!;
    s.selection.add({ wallIds: [wall.id] });
    openInActive(s, view().id);
    expect(s.selection.empty).toBe(true);
    // Rozdělené okno: výběr zůstal ve vedlejším půdorysu.
    s.selection.add({ wallIds: [wall.id] });
    const before = s.model;
    for (const key of ['Delete', 'Backspace', 'ArrowLeft'])
      mouse.key({ key, shift: false, ctrl: false, alt: false });
    expect(s.model).toBe(before);
  });

  it('základy 6, 15: app_view přiblíží situaci, ne půdorys pod ní', async () => {
    const { s, surface } = sample();
    const off = attachSite(s, s.active, surface);
    const [plan, site] = [{ ...s.viewport }, surface.viewport.s];
    expect((await runLiveCall(s, 'app.view', { zoomTo: ['cokoli'] })).ok).toBe(true);
    expect(surface.viewport.s).toBeGreaterThan(site);
    expect(s.viewport.s).toBe(plan.s);
    off();
  });

  it('navrh-situace S1 3: číslo se táhne myší jedním krokem Zpět, Esc tažení zruší, klik nic nepohne', () => {
    const { s, view, surface, mouse, at, number } = sample();
    const n = number('2268');
    const to = { x: n.at.x + 6000, y: n.at.y + 4000 };
    mouse.down(at(n.at));
    mouse.up(at(n.at));
    expect(pickedParcel(s)?.number).toBe('2268');
    expect(view().sitePlan?.numbers[n.parcel.id]).toBeUndefined();
    mouse.down(at(n.at));
    mouse.move(at(to));
    mouse.key({ key: 'Escape', shift: false, ctrl: false, alt: false });
    mouse.up(at(to));
    expect(number('2268').moved).toBe(false);
    mouse.down(at(n.at));
    mouse.move(at(to));
    mouse.up(at(to));
    expect(number('2268').moved).toBe(true);
    expect(number('2268').at.x).toBeCloseTo(to.x, -2);
    // Rámeček předvýběru jde s číslem.
    expect(surface.select.hovered?.at).toEqual(number('2268').at);
    s.undo();
    expect(number('2268').moved).toBe(false);
  });

  it('navrh-situace S1 5: pořadí a síla ze seznamu platí jen pro tento pohled', () => {
    const { s, view } = sample();
    newSite(s);
    const other = windowSite(s, s.active) as View;
    const before = viewBackdrops(s.model, other);
    const photo = viewBackdrops(s.model, view()).at(-1)!.id;
    moveBackdrop(s, view(), photo, 0);
    setBackdrop(s, view(), photo, { strength: 30 });
    expect(viewBackdrops(s.model, view())[0]).toMatchObject({ id: photo, strength: 30 });
    expect(viewBackdrops(s.model, s.model.views[other.id]!)).toEqual(before);
  });

  it('navrh-situace S1 6: uvedení zdroje je v kresbě, i když ho okno ukazuje jen ve spodní liště', () => {
    const { s, view, surface } = sample();
    const roles = viewDrawing(s, s.model, view().id).primitives.map((p) => p.source.role);
    expect(roles).toContain(SITE_ROLE.credit);
    expect(surface.tool.hint()).toMatch(/^Zdroj: ČÚZK, 2026, CC BY 4\.0/);
  });
});
