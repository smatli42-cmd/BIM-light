// Čalounění se zakládá a nastavuje v editoru nábytku jako pracovní deska (docs/STAV-nabytek-menu.md, E2; pokyn uživatele
// 2026-12-26): skupina v editoru sestavy, spojení skříní kolem mezery, v projektu jen souhrn. Data vymyšlená.
import {
  assemblyView,
  cabinetRow,
  gapsIn,
  itemPickId,
  itemsOfAssembly,
  pickedItem,
  type Cabinet,
  type Id,
  type Item,
} from '@bim-light/core';
import { render, type ComponentChild } from 'preact';
import { act } from 'preact/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { placeClick, placeHover, placeKey } from '../../interaction/item-placer.ts';
import { assemblyPick, setAssemblyPick, windowAssembly } from '../../session/assembly-editor.ts';
import { pickSoft, softItem, softPiece, softTool } from '../../session/assembly-soft.ts';
import { pickedBoardsOf } from '../../session/cabinet-board.ts';
import { placeStateOf } from '../../session/item-place-tool.ts';
import { windowCabinet } from '../../session/section-windows.ts';
import { Session } from '../../session/session.ts';
import { byId, El, fire, ids, installDom, must } from '../../testing/tiny-dom.ts';
import { TARGETS } from '../cabinet-menu/targets.ts';
import { takeSeat } from '../item-place/take.ts';
import { softAt, softShapes } from './soft-pics.tsx';
import { softUnfold } from './soft-stage.tsx';

const on = { menu: true };
vi.mock('../../flags.ts', async (real) => ({
  ...(await real<typeof import('../../flags.ts')>()),
  flag: (name: string) => name === 'nabytek-menu' && on.menu,
}));
installDom();
const { AssemblyPanel } = await import('./AssemblyPanel.tsx');
const { SelectedItemsInfo } = await import('../item/ItemInfo.tsx');
const { NewItemInfo } = await import('../item/NewItemInfo.tsx');
/** Všechny uzly pod uzlem. */
const nodes = (n: El): El[] => [n, ...n.childNodes.flatMap(nodes)];
const textOf = (n: El) =>
  nodes(n)
    .map((x) => x.data)
    .join('');
const N = 'STAV-nabytek-menu / Čalounění v editoru';

function setup(grouped = true) {
  const s = new Session();
  const storeyId = Object.keys(s.model.storeys)[0] as Id;
  const make = (x: number, name: string) => {
    const size = { width: 800, height: 1000, depth: 450, plinth: 0 };
    const r = s.run('cabinet.create', { storeyId, point: { x, y: 0 }, name, ...size });
    return (r.ok ? r.created[0] : '') as Id;
  };
  const [a, b] = [make(0, 'Levá'), make(1700, 'Pravá')];
  if (grouped) s.run('assembly.create', { memberIds: [a, b], name: 'Koutek' });
  const c = (id: Id) => s.model.cabinets[id] as Cabinet;
  const asm = () => must(Object.values(s.model.furnitureAssemblies)[0]);
  const root = new El('div');
  const draw = (v: ComponentChild) => act(() => render(v, root as never));
  const panel = () => draw(<AssemblyPanel s={s} a={asm()} />);
  const click = (testid: string) => (act(() => fire(byId(root, testid), 'click')), panel());
  /** Kurzor do mezery, volitelně čísla, klik. */
  const intoGap = (ref: Id) => {
    placeHover(s, ref, { spot: null, gap: must(gapsIn(cabinetRow(s.model, c(ref)))[0]), tol: 0 });
    placeClick(s, ref);
  };
  const place = (mount: object) => {
    const r = s.run('item.place', { template: 'cushionPanel', mount });
    return s.model.items[(r.ok ? r.created[0] : '') as Id] as Item;
  };
  return { s, a, b, c, asm, root, draw, panel, click, intoGap, place };
}

beforeEach(() => void (on.menu = true));

describe(`${N} 1: v editoru sestavy`, () => {
  it(`${N} 1: skupina Čalounění – sedák do mezery, pole výšky sedu, řádek a smazání`, () => {
    const { s, a, asm, root, panel, click, intoGap } = setup();
    panel();
    click('asm-soft-sedakMezi');
    expect(softTool(s, asm())).toMatchObject({ pose: 'seat' });
    expect(softUnfold(s, asm(), 'front')?.kind).toBe('row');
    intoGap(a);
    panel();
    const it = must(softItem(s, asm()));
    expect(it).toMatchObject({ params: { width: 896 }, mount: { kind: 'between' } });
    const level = byId(root, 'cm-item-level');
    level.value = '400';
    for (const k of ['input', 'change', 'blur']) act(() => fire(level, k));
    expect(softItem(s, asm())?.mount).toMatchObject({ level: 400 });
    click(`asm-soft-x-${it.id}`);
    expect(s.model.items).toEqual({});
    expect(softItem(s, asm())).toBeNull();
  });

  it(`${N} 5: panel na stěnu patří vybranému kusu a velká kresba ukáže stěnu za ním`, () => {
    const { s, b, asm, panel, click } = setup();
    setAssemblyPick(s, asm().id, b);
    panel();
    click('asm-soft-panelZed');
    expect(assemblyPick(asm().id)).toBeNull();
    expect(softUnfold(s, asm(), 'front')).toMatchObject({ kind: 'face', face: { host: { behind: b } } });
    placeHover(s, b, {
      spot: { host: { behind: b }, side: 'front', u: 400, v: 1300, seen: 'both' },
      ...{ gap: null, tol: 0 },
    });
    placeKey(s, b, { key: 'Enter' });
    expect(softItem(s, asm())?.mount).toMatchObject({ host: { behind: b } });
    expect(itemsOfAssembly(s.model, asm())).toHaveLength(1);
  });

  it(`${N} 1: výběr kusu zruší výběr panelu i nástroj v ruce`, () => {
    const { s, a, b, asm, panel, click, place } = setup();
    const it = place({ kind: 'between', cabinets: [a, b] });
    pickSoft(s, asm(), it);
    expect(softItem(s, asm())?.id).toBe(it.id);
    setAssemblyPick(s, asm().id, b);
    expect([softItem(s, asm()), softPiece(s, asm())?.id]).toEqual([null, b]);
    panel();
    click('asm-soft-calPanel');
    setAssemblyPick(s, asm().id, null);
    expect(softTool(s, asm())).toBeNull();
  });
});

describe(`${N} 1: klik do pohledu na sestavu`, () => {
  it(`${N} 1: panel na stěně za kusem jde vybrat vedle kusu, zakrytý kusem ne`, () => {
    const { s, a, asm, place } = setup();
    const it = place({ kind: 'face', host: { behind: a }, u: 400, v: 1000 });
    const v = assemblyView(s.model, asm());
    const at = (z: number, covered: boolean) =>
      softAt(softShapes(s.model, asm(), v), 'front', null, 400, z, covered)?.id;
    expect([at(1100, false), at(900, true), at(1700, false)]).toEqual([it.id, undefined, undefined]);
  });
});

describe(`${N} 4: sedák mezi skříněmi mimo sestavu`, () => {
  it(`${N} 4: klik nic nezaloží a nabídne spojit; přijetí spojí, vloží a otevře editor sestavy – jeden krok Zpět`, () => {
    const { s, a, c, asm, intoGap } = setup(false);
    TARGETS.sedakMezi?.run({ s, c: c(a) });
    const before = s.model;
    intoGap(a);
    expect(s.model).toBe(before);
    expect(placeStateOf(a)?.join).not.toBeNull();
    placeKey(s, a, { key: 'Escape' });
    expect(placeStateOf(a)).toMatchObject({ join: null });
    intoGap(a);
    placeKey(s, a, { key: 'Enter' });
    expect(asm().memberIds).toHaveLength(2);
    expect(windowAssembly(s, s.active)?.id).toBe(asm().id);
    expect(softItem(s, asm())?.mount).toMatchObject({ kind: 'between' });
    s.undo();
    expect([Object.keys(s.model.furnitureAssemblies), Object.keys(s.model.items)]).toEqual([[], []]);
  });

  it(`${N} 4: volná skříň se přidá k sestavě té druhé, dvě sestavy se sloučí`, () => {
    for (const both of [false, true]) {
      const { s, a, b, c, asm, intoGap } = setup(false);
      s.run('assembly.create', { memberIds: [a], name: 'První' });
      if (both) s.run('assembly.create', { memberIds: [b], name: 'Druhá' });
      takeSeat(s, c(a), 'sedakMezi', 'seat');
      intoGap(a);
      placeKey(s, a, { key: 'Enter' });
      expect(Object.keys(s.model.furnitureAssemblies)).toHaveLength(1);
      expect([...asm().memberIds].sort()).toEqual([a, b].sort());
    }
  });

  it(`${N} 4: v editoru skříně ze sestavy dlaždice otevře editor sestavy se sedákem v ruce`, () => {
    const { s, a, c, asm } = setup();
    TARGETS.sedakMezi?.run({ s, c: c(a) });
    expect(windowAssembly(s, s.active)?.id).toBe(asm().id);
    expect(softTool(s, asm())).toMatchObject({ pose: 'seat' });
  });
});

describe(`${N} 2: v projektu`, () => {
  it(`${N} 2: info box panelu má jen souhrn, Upravit v editoru a Smazat; otevře editor s vybraným panelem`, () => {
    const { s, a, b, c, asm, root, draw, place } = setup();
    const side = must(c(a).boards.find((x) => x.name === 'bok levý')).id;
    const it = place({ kind: 'face', host: { board: [a, side] } });
    draw(<SelectedItemsInfo s={s} items={[it]} />);
    expect(ids(root).filter((x) => x.startsWith('item-'))).toEqual([
      ...['item-info', 'item-part-project', 'item-editor-open', 'item-part-summary', 'item-part-delete'],
    ]);
    act(() => fire(byId(root, 'item-editor-open'), 'click'));
    expect(windowCabinet(s, s.active)).toBe(a);
    expect(pickedItem(s.model, pickedBoardsOf(a)[0])?.id).toBe(it.id);
    // Sedák: editor sestavy.
    const seat = place({ kind: 'between', cabinets: [a, b] });
    draw(<SelectedItemsInfo s={s} items={[seat]} />);
    act(() => fire(byId(root, 'item-editor-open'), 'click'));
    expect(windowAssembly(s, s.active)?.id).toBe(asm().id);
    expect(softItem(s, asm())?.id).toBe(seat.id);
    act(() => fire(byId(root, 'item-part-delete'), 'click'));
    expect(Object.keys(s.model.items)).toEqual([it.id]);
  });

  it(`${N} 2: sedák mezi volnými skříněmi (AI) nabídne Seskupit a upravit v editoru`, () => {
    const { s, a, b, asm, root, draw, place } = setup(false);
    const seat = place({ kind: 'between', cabinets: [a, b] });
    draw(<SelectedItemsInfo s={s} items={[seat]} />);
    expect(textOf(byId(root, 'item-editor-open'))).toBe('Seskupit a upravit v editoru');
    act(() => fire(byId(root, 'item-editor-open'), 'click'));
    expect(softItem(s, asm())?.id).toBe(seat.id);
  });

  it(`${N} 2: panel na pracovní desce (AI) – volné skříně seskupí a otevře editor sestavy s vybraným panelem`, () => {
    const { s, a, b, asm, root, draw, panel, place } = setup(false);
    const w = s.run('worktop.create', { cabinetIds: [a] });
    const it = place({ kind: 'face', host: { worktop: w.ok ? w.created[0] : '' } });
    draw(<SelectedItemsInfo s={s} items={[it]} />);
    expect(textOf(byId(root, 'item-editor-open'))).toBe('Seskupit a upravit v editoru');
    act(() => fire(byId(root, 'item-editor-open'), 'click'));
    expect(asm().memberIds).not.toContain(b);
    expect(softItem(s, asm())?.id).toBe(it.id);
    expect(softUnfold(s, asm(), 'front')).toMatchObject({ kind: 'face' });
    panel();
    expect(ids(root)).toContain('cm-item-width');
  });

  it(`${N} 2, 6: nástroj Předmět nenabízí čalouněný panel, jiné předměty ano; bez přepínače jako dřív`, () => {
    const { s, root, draw } = setup();
    const values = () => {
      draw(<NewItemInfo key={String(Math.random())} s={s} />);
      return nodes(byId(root, 'item-new-template'))
        .filter((n) => n.localName === 'option')
        .map((o) => o.value || o.getAttribute('value'));
    };
    expect(values()).not.toContain('cushionPanel');
    expect(values()).toEqual(expect.arrayContaining(['chair', 'printer']));
    on.menu = false;
    expect(values()).toContain('cushionPanel');
  });

  it(`${N} 5: samostatný panel na stěně bez nábytku (AI) si v projektu nechá svá pole`, () => {
    const { s, root, draw } = setup();
    const storeyId = Object.keys(s.model.storeys)[0];
    s.run('wall.chain', {
      ...{ storeyId, typeId: Object.keys(s.model.wallTypes)[0] },
      points: [
        { x: 0, y: 3000 },
        { x: 4000, y: 3000 },
      ],
    });
    const wall = must(Object.values(s.model.elements).find((e) => e.category === 'wall')).id;
    const r = s.run('item.place', {
      template: 'cushionPanel',
      mount: { kind: 'face', host: { wall } },
      ...{ point: { x: 1500, y: 2900 }, elevation: 500 },
    });
    const it = s.model.items[(r.ok ? r.created[0] : '') as Id] as Item;
    draw(<SelectedItemsInfo s={s} items={[it]} />);
    expect(itemPickId(s.model, it)).toBe(`panel:${it.id}`);
    expect(ids(root)).toContain('item-param-width');
  });
});
