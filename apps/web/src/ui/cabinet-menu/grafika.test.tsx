// Menu nábytku, skupina Grafika (navrh-atyp-nabytek-2 3.12, atyp A6): piktogram, text a logo klikem na plochu, míry
// číslem, Nastavit, tah myší. Klik i tah dají totéž co příkaz z registru.
import {
  boardFace,
  graphicEdges,
  graphicsOf,
  planBoardJob,
  type Cabinet,
  type FaceSpot,
  type MountSide,
} from '@bim-light/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { graphicDragHost } from '../../interaction/graphic-drag.ts';
import { placeClick, placeHover, placeKey } from '../../interaction/item-placer.ts';
import { pickBoard, pickedBoardsOf } from '../../session/cabinet-board.ts';
import { menuOf } from '../../session/cabinet-menu.ts';
import { addAsset } from '../../session/graphic-upload.ts';
import { placeToolOf } from '../../session/item-place-tool.ts';
import { byId, fire, installDom } from '../../testing/tiny-dom.ts';
import { menuRig, type RigKind } from '../../testing/menu-rig.tsx';

vi.mock('../../flags.ts', async (real) => ({
  ...(await real<typeof import('../../flags.ts')>()),
  flag: () => true,
}));
installDom();
const { MenuPanel } = await import('./MenuPanel.tsx');
const { AssetPic } = await import('./graphic-parts.tsx');
const A6 = 'navrh-atyp-nabytek-2 3.12 / A6';
const LOGO =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 100"><rect width="300" height="100" fill="#1d4f91"/></svg>';

const must = <V,>(v: V | null | undefined): V => v ?? expect.fail('chybí');

function rig(kind?: RigKind) {
  const r = menuRig(MenuPanel, kind);
  const board = (test: (b: Cabinet['boards'][number]) => boolean) => must(r.c().boards.find(test));
  const door = () => board((b) => b.role === 'door');
  const over = (id: string, side: MountSide, u: number, v: number, tol = 0) => {
    const spot: FaceSpot = { host: { board: [r.id, id] }, side, u, v, seen: 'both' };
    placeHover(r.s, r.id, { spot, gap: null, tol });
    return spot;
  };
  const set = (testid: string, value: string, event = 'change') => {
    const el = byId(r.root, testid);
    Object.assign(el, { value });
    fire(el, 'input');
    fire(el, event);
    r.draw();
  };
  const last = () => must(graphicsOf(r.c()).at(-1));
  return { ...r, door, over, set, last, press: () => (placeClick(r.s, r.id), r.draw()) };
}
const file = (name: string, text: string, size?: number) => {
  const f = new File([text], name, { type: 'image/svg+xml' });
  if (size) Object.defineProperty(f, 'size', { value: size });
  return f;
};
/** Čtení souboru v testu bez prohlížeče. */
class Reader {
  result = '';
  onload: (() => void) | null = null;
  readAsDataURL(f: File) {
    void f.text().then((t) => {
      this.result = `data:image/svg+xml;base64,${btoa(t)}`;
      this.onload?.();
    });
  }
}
vi.stubGlobal('FileReader', Reader);
afterEach(() => vi.clearAllMocks());

describe(`${A6}: přidat grafiku`, () => {
  it(`${A6}: piktogram klikem na dvířka, výsledek je vybraný v Nastavit; klik = příkaz z plánu`, () => {
    const r = rig();
    r.show('nic', 'pridat', 'grafika');
    r.click('cm-fn-gr_plast');
    expect(r.ids()).toEqual(expect.arrayContaining(['cm-tool', 'cm-gr-size', 'cm-gr-tech-engrave']));
    const spot = r.over(r.door().id, 'front', 150, 300);
    const plan = must(planBoardJob(r.s.model, r.c(), must(placeToolOf(r.id)?.job), spot, { tol: 0 }));
    r.press();
    const { f } = r.last();
    expect(f).toMatchObject({ host: r.door().id, side: 'front' });
    expect(f.graphic).toMatchObject({ source: { symbol: 'plast' }, technique: 'engrave' });
    expect(pickedBoardsOf(r.id)).toEqual([`fit:${f.id}`]);
    expect(menuOf(r.c())).toMatchObject({ tab: 'nastavit', page: null });
    r.s.undo();
    r.s.run(plan.command.name, plan.command.params);
    expect({ ...r.last().f, id: '' }).toEqual({ ...f, id: '' });
  });

  it(`${A6}: text s výškou, provedením a natočením; další text je převezme`, () => {
    const r = rig();
    r.show('nic', 'pridat', 'grafika');
    r.click('cm-fn-gr_text');
    r.set('cm-gr-text', 'BAR');
    r.set('cm-gr-size', '80');
    r.click('cm-gr-tech-mill');
    r.over(r.door().id, 'front', 200, 400);
    placeKey(r.s, r.id, { key: ' ' } as KeyboardEvent);
    r.press();
    const own = { source: { kind: 'text', text: 'BAR' }, technique: 'mill', height: 80 };
    expect(r.last().f.graphic).toMatchObject({ ...own, angle: 90 });
    r.show('nic', 'pridat', 'grafika');
    r.click('cm-fn-gr_text');
    r.over(r.door().id, 'front', 200, 900);
    r.press();
    expect(r.last().f.graphic).toMatchObject(own);
    expect(r.last().f.graphic.angle ?? 0).toBe(0);
  });

  it(`${A6}: nahrané logo je v dlaždicích projektu; velký a podvržený soubor se odmítne`, async () => {
    const r = rig();
    expect(await addAsset(r.s, file('velke.svg', LOGO, 1024 * 1024 + 1))).toBeNull();
    const evil = LOGO.replace('<rect', '<script>alert(1)</script><rect');
    expect(await addAsset(r.s, file('zly.svg', evil))).toBeNull();
    expect(await addAsset(r.s, file('neni.png', 'nic'))).toBeNull();
    expect(r.s.model.assets).toEqual({});
    expect(await addAsset(r.s, file('logo.svg', LOGO))).toBeTruthy();
    r.show('nic', 'pridat', 'grafika');
    r.click('cm-asset-logo.svg');
    r.over(r.door().id, 'front', 200, 400);
    r.press();
    expect(r.last().f.graphic).toMatchObject({ technique: 'print', source: { kind: 'asset' } });
    r.show('nic', 'pridat', 'grafika');
    expect(r.ids()).not.toContain('cm-asset-clean');
  });

  it(`${A6}: nepoužité soubory smaže tlačítko jedním krokem Zpět`, async () => {
    const r = rig();
    await addAsset(r.s, file('logo.svg', LOGO));
    r.show('nic', 'pridat', 'grafika');
    r.click('cm-asset-clean');
    expect(r.s.model.assets).toEqual({});
    r.s.undo();
    expect(Object.values(r.s.model.assets)).toHaveLength(1);
  });

  it.each(['skrin', 'stul', 'pult'] as const)(`${A6}: skupina Grafika je v přehledu (%s)`, (kind) => {
    const r = rig(kind);
    r.show('nic', 'pridat');
    expect(r.ids()).toContain('cm-group-grafika');
  });
});

describe(`${A6}: nastavit a táhnout`, () => {
  function placed() {
    const r = rig();
    const p = { cabinetId: r.id, host: r.door().id, symbol: 'plast', height: 90, left: 60, top: 200 };
    r.s.run('cabinet.addGraphic', p);
    const { f } = r.last();
    pickBoard(r.s, r.id, `fit:${f.id}`);
    r.draw();
    return { ...r, tid: `cm-fit-${f.id}`, pickId: `fit:${f.id}` };
  }
  const edges = (r: ReturnType<typeof rig>) => {
    const { b, f } = r.last();
    return graphicEdges(boardFace(b, f.side), f.graphic);
  };

  it(`${A6}: panel ukáže obsah, provedení a kóty; změna hrany grafikou nehne`, () => {
    const r = placed();
    const tid = must(r.ids().find((x) => x.endsWith('-from-x'))).replace(/-from-x$/, '');
    const was = edges(r);
    r.set(`${tid}-from-x`, 'right');
    r.set(`${tid}-from-y`, 'bottom');
    expect(r.last().f.graphic.at).toMatchObject({ x: { from: 'right' }, y: { from: 'bottom' } });
    expect(edges(r).left).toBeCloseTo(was.left, 1);
    expect(edges(r).top).toBeCloseTo(was.top, 1);
    r.click(`${tid}-symbol-bio`);
    r.click(`${tid}-tech-sticker`);
    expect(r.last().f.graphic).toMatchObject({ source: { symbol: 'bio' }, technique: 'sticker' });
    r.click(`${tid}-center-x`);
    expect(edges(r).left).toBeCloseTo(edges(r).right, 1);
  });

  it(`${A6}: přesunout jinam vezme grafiku do ruky a klik ji dá na jinou plochu`, () => {
    const r = placed();
    const move = must(r.ids().find((x) => x.endsWith('-move')));
    r.click(move);
    const side = must(r.c().boards.find((b) => b.orientation === 'side' && !b.gen?.startsWith('bar')));
    r.over(side.id, 'left', 200, 500);
    r.press();
    expect(graphicsOf(r.c()).map((x) => [x.b.id, x.f.side])).toEqual([[side.id, 'left']]);
  });

  it(`${A6}: tah v pohledu posune o stejný kus, chytne střed a je to jeden krok Zpět; Esc vrátí`, () => {
    const r = placed();
    const o = {
      plane: (p: { x: number; z: number }) => ({ x: p.x, y: p.z }),
      tol: 5,
      click() {},
      moved() {},
    };
    const host = () => must(graphicDragHost(r.s, r.id, r.pickId, o));
    const was = edges(r);
    const h = host();
    h.begin();
    h.apply({ x: 11, y: -30 }, true);
    h.commit();
    expect(edges(r).left).toBeCloseTo(was.left + 11, 1);
    expect(edges(r).top).toBeCloseTo(was.top + 30, 1);
    r.s.undo();
    expect(edges(r)).toEqual(was);
    const c = host();
    c.begin();
    const step = c.apply({ x: (was.right - was.left) / 2 + 3, y: 0 }, false);
    expect(step?.label).toContain('osa');
    expect(r.last().f.graphic.at.x).toEqual({ from: 'center', mm: 0 });
    c.rollback();
    expect(edges(r)).toEqual(was);
  });
});

it(`${A6}, základ 35: podvržený nebo poškozený záznam souboru se v menu nenačte ani ho neshodí`, () => {
  const base = { id: 'a', name: 'x', width: 10, height: 10 };
  const bad = [
    { ...base, kind: 'png', data: 'https://example.com/x.png' },
    { ...base, kind: 'shapes' },
    { ...base, kind: 'jine' },
  ];
  for (const a of bad) {
    const pic = JSON.stringify(AssetPic({ a: a as never }));
    expect(pic).toContain('cm-asset-broken');
    expect(pic).not.toContain('example.com');
  }
});
