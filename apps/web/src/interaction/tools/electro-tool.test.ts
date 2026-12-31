// Elektro E2a (návrh elektro K2 3.3, 3.4): nástroj Elektro vkládá klikem, mezerník
// přehodí stranu, nástroj zůstane; nástroj Výběr vybere klikem do značky, tažení posune po stěně, mezerník
// přehodí stranu; rámeček elektro bere. Přepínač je tu zapnutý (vi.mock), bez něj hlídá box-select.test.ts.
import {
  buildSample,
  electroSymbolDisc,
  findSample,
  sequentialIds,
  type ElectroElement,
  type Model,
  type Vec2,
} from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Session } from '../../session/session.ts';
import { electroDefaults } from '../../session/electro-defaults.ts';
import { at, attachPlan } from '../../testing/house-session.ts';

function setup(from: string | Model = 'elektro-vkladani') {
  const model = typeof from === 'string' ? buildSample(findSample(from)!, sequentialIds()) : from;
  const s = new Session(model);
  const plan = attachPlan(s);
  const px = (w: Vec2, o = {}) => ({ ...at(s.viewport.toScreen(w).x, s.viewport.toScreen(w).y), ...o });
  const click = (w: Vec2, o = {}) => {
    plan.controller.down(px(w, o));
    plan.controller.up(px(w, o));
  };
  const space = () => plan.controller.key({ key: ' ', shift: false, ctrl: false, alt: false });
  const els = () => Object.values(s.model.electroElements);
  return { s, plan, px, click, space, els };
}

const wallHost = (el: ElectroElement | undefined) => (el?.host.kind === 'wall' ? el.host : null);

describe('návrh elektro K2 3.3: nástroj Elektro (E2a)', () => {
  it('návrh elektro K2 3.3 / 1: klik u líce vloží zásuvku, mezerník přehodí stranu, nástroj zůstane zapnutý', () => {
    const { s, click, space, els } = setup();
    const socket = wallHost(els().find((e) => e.typeId === 'et-socket2'));
    s.setTool('electro');
    electroDefaults(s).typeId = 'et-socket';
    const before = els().length;
    click({ x: 3000, y: 4850 });
    const first = wallHost(els().at(-1));
    expect(els()).toHaveLength(before + 1);
    expect(first).toMatchObject({ wallId: socket?.wallId, side: socket?.side });
    space();
    click({ x: 3500, y: 4850 });
    expect(wallHost(els().at(-1))?.side).not.toBe(first?.side);
    expect(s.tool.id).toBe('electro');
  });

  it('návrh elektro K2 3.3 / kontrola editorů: výška z panelu se v náhledu ukáže hned, i když myš stojí', () => {
    const { s, plan, px } = setup();
    s.setTool('electro');
    electroDefaults(s).typeId = 'et-socket';
    plan.controller.move(px({ x: 3000, y: 4850 }));
    const height = () => Object.values(s.tool.overlay().previewModel?.electroElements ?? {}).at(-1)?.height;
    expect(height()).not.toBe(1250);
    electroDefaults(s).height = 1250;
    expect(height()).toBe(1250);
  });

  it('návrhy 12-30 / A17: v projektu bez přepínače č. 7 ho nástroj ukáže v náhledu a klikem vloží', () => {
    const model = buildSample(findSample('elektro-vkladani')!, sequentialIds());
    const { 'et-switch7': _new, ...electroTypes } = model.electroTypes;
    const { s, plan, px, click, els } = setup({ ...model, electroTypes });
    s.setTool('electro');
    electroDefaults(s).typeId = 'et-switch7';
    plan.controller.move(px({ x: 3000, y: 4850 }));
    expect(Object.values(s.tool.overlay().previewModel?.electroElements ?? {}).at(-1)?.typeId).toBe(
      'et-switch7',
    );
    expect(s.model.electroTypes['et-switch7']).toBeUndefined();
    click({ x: 3000, y: 4850 });
    expect(els().at(-1)?.typeId).toBe('et-switch7');
    expect(s.model.electroTypes['et-switch7']?.name).toBe('Přepínač č. 7');
  });

  it('návrh elektro K2 3.3 / 2: typ na stěnu mimo stěnu nevloží nic a ukáže hlášku', () => {
    const { s, click, els } = setup();
    s.setTool('electro');
    electroDefaults(s).typeId = 'et-socket';
    const before = els().length;
    click({ x: 2500, y: 2000 });
    expect(els()).toHaveLength(before);
    expect(s.toasts.at(-1)?.text).toBe('Klikni na stěnu');
  });

  it('návrh elektro K2 3.3 / 3: svítidlo u středu místnosti se přichytí ke středu', () => {
    const { s, click, els } = setup();
    s.setTool('electro');
    electroDefaults(s).typeId = 'et-lamp';
    click({ x: 6600, y: 2400 });
    const h = els().at(-1)?.host;
    expect(h?.kind).toBe('free');
    expect(h?.kind === 'free' && Math.abs(h.point.y - 2500)).toBeLessThan(1);
  });
});

describe('návrh elektro K2 3.4: výběr elektro prvku (E2a)', () => {
  it('návrh elektro K2 3.4 / 1: klik do značky vybere, tažení posune po stěně, mezerník přehodí stranu', () => {
    const { s, plan, px, click, space, els } = setup();
    const el = els().find((e) => e.typeId === 'et-socket2')!;
    const c = electroSymbolDisc(s.model, el, s.view)!.center;
    click(c);
    expect(s.selection.of('electroIds')).toEqual([el.id]);
    plan.controller.down(px(c));
    plan.controller.move(px({ x: c.x + 250, y: c.y }));
    plan.controller.move(px({ x: c.x + 500, y: c.y }));
    plan.controller.up(px({ x: c.x + 500, y: c.y }));
    const moved = wallHost(s.model.electroElements[el.id]);
    expect(Math.abs((moved?.offset ?? 0) - (wallHost(el)?.offset ?? 0))).toBeCloseTo(500, -1);
    space();
    expect(wallHost(s.model.electroElements[el.id])?.side).not.toBe(wallHost(el)?.side);
  });

  it('návrh elektro K2 3.4 / 2: s přepínačem rámeček elektro vybere', () => {
    const { s, plan, px } = setup('registr-druhu');
    const style = Object.values(s.model.display.styles).find((x) => x.name === 'Elektro')!;
    s.run('view.setStyle', { viewId: s.viewId, styleId: style.id });
    const el = Object.values(s.model.electroElements)[0]!;
    const c = electroSymbolDisc(s.model, el, s.view)!.center;
    plan.controller.down(px({ x: c.x - 600, y: c.y - 600 }));
    plan.controller.move(px({ x: c.x + 600, y: c.y + 600 }));
    plan.controller.up(px({ x: c.x + 600, y: c.y + 600 }));
    expect(s.selection.of('electroIds')).toEqual([el.id]);
  });
});
