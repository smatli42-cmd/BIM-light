// Místa, kde se potkávají etapy 2 (čalounění a díly rukou) a 4 (stoly, lavice, pult, deska, nohy klikem) menu nábytku
// (docs/maketa-menu-nabytku.md, docs/STAV-nabytek-menu.md). Data vymyšlená.
import {
  boardBox,
  itemPickId,
  pickedItem,
  viewMap,
  type Board,
  type CabinetProfilePart,
  type Id,
  type Item,
  type Vec2,
} from '@bim-light/core';
import { describe, expect, it, vi } from 'vitest';
import { Viewport } from '../../canvas/viewport.ts';
import { placeKey } from '../../interaction/item-placer.ts';
import { pickBoard, pickedBoardsOf } from '../../session/cabinet-board.ts';
import { legToolOf } from '../../session/cabinet-leg-tool.ts';
import { menuOf, pickKindOf } from '../../session/cabinet-menu.ts';
import { editorToolOn, escapeEditorTool } from '../../session/cabinet-tools.ts';
import { placeToolOf } from '../../session/item-place-tool.ts';
import { menuRig, newRig, type RigKind } from '../../testing/menu-rig.tsx';
import { installDom } from '../../testing/tiny-dom.ts';
import { selection3d } from '../cabinet-editor/editor-3d-pick.ts';
import { remove } from '../cabinet-editor/editor-actions.ts';
import { click, down, type Ui } from '../cabinet-editor/editor-input.ts';
import { panelItem } from './item/ItemPanel.tsx';

vi.mock('../../flags.ts', async (real) => ({
  ...(await real<typeof import('../../flags.ts')>()),
  flag: () => true,
}));

installDom();
const { MenuPanel } = await import('./MenuPanel.tsx');
const { NewPanel } = await import('./new/NewPanel.tsx');
const P = 'maketa-menu-nabytku 5 spojení etap 2 a 4';
const KINDS: readonly RigKind[] = ['skrin', 'stul', 'lavice', 'pult', 'deska', 'police'];

function rig(kind: RigKind) {
  const r = menuRig(MenuPanel, kind);
  const { s, id } = r;
  /** Panel na desku; vrátí označení výběru. */
  const panel = (b: Board, side: string, params = { width: 200, height: 100, thickness: 30 }) => {
    const mount = { kind: 'face', host: { board: [id, b.id] }, side, edges: { left: 50, top: 5 } };
    const made = s.run('item.place', { template: 'cushionPanel', params, mount });
    const it = made.ok ? s.model.items[made.created[0] as Id] : undefined;
    return it ? (itemPickId(s.model, it) ?? '') : '';
  };
  const part = (gen: string) => r.c().profileParts?.find((p) => p.gen === gen) as CabinetProfilePart;
  const v = new Viewport();
  v.s = 0.4;
  const ui = { labels: [], hover: null, cut: null, onDim: () => undefined } as unknown as Ui;
  const ev = { button: 0, altKey: false, preventDefault: () => undefined } as unknown as MouseEvent;
  const at = (kind2: 'plan' | 'front', p: Vec2) => v.toScreen(viewMap(s.model, r.c(), kind2).to(p));
  return {
    ...{ ...r, panel, part, v, ui, ev, at },
    press: (view: 'plan' | 'front', p: Vec2) => down(s, id, view, v, at(view, p), ev, ui),
    click: (view: 'plan' | 'front', p: Vec2) => click(s, id, view, v, at(view, p), ev, ui),
    tap: r.click,
  };
}

describe(P, () => {
  it.each(KINDS)(`${P}: %s nabízí čalounění i díly z AI a panel jde vzít do ruky`, (kind) => {
    const r = rig(kind);
    r.show('nic', 'pridat', 'aidily');
    expect(r.ids()).toEqual(
      expect.arrayContaining(['cm-dil-handleBar', 'cm-ai-new'].slice(kind === 'stul' ? 1 : 0)),
    );
    r.show('nic', 'pridat', 'calouneni');
    r.tap('cm-fn-calPanel');
    expect(placeToolOf(r.id)?.template).toBe('cushionPanel');
    expect(r.ids()).toContain('cm-panel-width');
    escapeEditorTool(r.s, r.id);
    expect(placeToolOf(r.id)).toBeNull();
  });

  it.each(KINDS)(`${P}: %s drží panel, výběr panelu otevře jeho Nastavit`, (kind) => {
    const r = rig(kind);
    const b = r.c().boards.find((x) => x.orientation === 'flat') as Board;
    const pick = r.panel(b, 'top');
    expect(pick).toMatch(/^panel:/);
    pickBoard(r.s, r.id, pick);
    expect(pickKindOf(r.c())).toBe('panel');
    expect(menuOf(r.c()).tab).toBe('nastavit');
    r.draw();
    expect(r.ids()).toEqual(expect.arrayContaining(['cm-item-width', 'cm-hold-board', 'cm-item-move']));
  });

  it(`${P}: panel na lavici, pultu a desce stolu zůstane po změně rozměrů kusu na své desce`, () => {
    for (const [kind, gen, side, change] of [
      ['lavice', 'kit:backrest', 'front', { seatHeight: 480, width: 1600 }],
      ['pult', 'kit:front', 'front', { ledgeHeight: 1200, width: 2000 }],
    ] as const) {
      const r = rig(kind);
      const b = r.c().boards.find((x) => x.gen === gen) as Board;
      const pick = r.panel(b, side);
      expect(r.s.run('cabinet.setKit', { cabinetId: r.id, ...change }).ok).toBe(true);
      const mount = pickedItem(r.s.model, pick)?.mount;
      expect(mount).toMatchObject({ host: { board: [r.id, b.id] } });
      expect(r.c().boards.find((x) => x.id === b.id)?.gen).toBe(gen);
    }
    const r = rig('stul');
    const top = r.c().boards[0] as Board;
    const pick = r.panel(top, 'top');
    expect(r.s.run('cabinet.setTable', { cabinetId: r.id, width: 2000, shape: 'rounded' }).ok).toBe(true);
    expect(pickedItem(r.s.model, pick)?.mount).toMatchObject({
      host: { board: [r.id, r.c().boards[0]?.id] },
    });
  });

  it(`${P}: nástroj noha a panel v ruce se vypínají navzájem, Esc vypne oba, mezerník otáčí jen panel`, () => {
    const r = rig('stul');
    r.show('nic', 'pridat', 'podnoz');
    r.tap('cm-fn-nohaPl');
    expect(legToolOf(r.id)).not.toBeNull();
    expect(placeKey(r.s, r.id, { key: ' ' })).toBe(false);
    r.show('nic', 'pridat', 'calouneni');
    r.tap('cm-fn-calPanel');
    expect(legToolOf(r.id)).toBeNull();
    placeKey(r.s, r.id, { key: ' ' });
    expect(placeToolOf(r.id)?.angle).toBe(90);
    r.s.changed();
    escapeEditorTool(r.s, r.id);
    expect(editorToolOn(r.id)).toBe(false);
  });

  it(`${P}: Delete smaže vybranou nohu i panel jedním krokem Zpět`, () => {
    const r = rig('stul');
    const pick = r.panel(r.c().boards[0] as Board, 'top');
    const legs = r.c().profileParts?.length ?? 0;
    pickBoard(r.s, r.id, `prof:${r.part('table:leg:fl').id}`);
    pickBoard(r.s, r.id, pick, true);
    expect(pickedBoardsOf(r.id)).toHaveLength(2);
    remove(r.s, r.c());
    expect(pickedItem(r.s.model, pick)).toBeNull();
    expect(r.c().profileParts).toHaveLength(legs - 1);
    r.s.undo();
    expect(pickedItem(r.s.model, pick)).not.toBeNull();
    expect(r.c().profileParts).toHaveLength(legs);
  });

  it(`${P}: panel na desce nad nohou jde v půdorysu vybrat i táhnout, vybraná noha se táhne dál`, () => {
    const r = rig('stul');
    const leg = r.part('table:leg:fl').path[0] as Vec2;
    const top = r.c().boards[0] as Board;
    const k = boardBox(top);
    const pick = r.panel(top, 'top', { width: k.dx - 100, height: k.dy - 10, thickness: 30 });
    r.click('plan', leg);
    expect(pickedBoardsOf(r.id)).toEqual([pick]);
    pickBoard(r.s, r.id, null);
    const before = r.part('table:leg:fl').path[0];
    const host = r.press('plan', leg);
    host?.begin();
    host?.apply({ x: 5, y: 0 }, true);
    host?.commit();
    expect(r.part('table:leg:fl').path[0]).toEqual(before);
    expect(pickedBoardsOf(r.id)).toEqual([pick]);
    pickBoard(r.s, r.id, `prof:${r.part('table:leg:fl').id}`);
    const again = r.press('plan', leg);
    again?.begin();
    expect(pickedBoardsOf(r.id)).toEqual([`prof:${r.part('table:leg:fl').id}`]);
    again?.rollback();
  });

  it(`${P}: panel schovaný za nohou stolu klik do čela na nohu nevybere`, () => {
    const r = rig('stul');
    // Svislá deska přes celý stůl uprostřed hloubky, panel na jejím líci je za přední nohou.
    const made = r.s.run('cabinet.addBoard', {
      ...{ cabinetId: r.id, name: 'clona', role: 'panel', orientation: 'front' },
      ...{ x: 0, y: 450, z: 300, length: 1800, width: 300, thickness: 18 },
    });
    expect(made.ok).toBe(true);
    const b = r.c().boards.find((x) => x.name === 'clona') as Board;
    const pick = r.panel(b, 'front', { width: 1700, height: 280, thickness: 30 });
    expect(pick).not.toBe('');
    const front = (r.c().profileParts ?? []).filter((p) => p.gen?.startsWith('table:leg:'));
    const leg = front.sort((p, q) => (p.path[0]?.y ?? 0) - (q.path[0]?.y ?? 0))[0] as CabinetProfilePart;
    r.click('front', { x: leg.path[0]?.x ?? 0, y: 450 });
    expect(pickedBoardsOf(r.id)).toEqual([`prof:${leg.id}`]);
    pickBoard(r.s, r.id, null);
    r.click('front', { x: 900, y: 450 });
    expect(pickedBoardsOf(r.id)).toEqual([pick]);
  });

  it(`${P}: ve 3D svítí celá noha i vybraný panel`, () => {
    const r = rig('stul');
    const pick = r.panel(r.c().boards[0] as Board, 'top');
    const leg = `prof:${r.part('table:leg:fl').id}`;
    const shown = selection3d(r.s.model, r.c(), [leg, pick]);
    expect(shown).toContain(pickedItem(r.s.model, pick)?.id);
    expect(shown.some((x) => x.startsWith(leg))).toBe(true);
  });

  it(`${P}: panel a díl patří editoru – v přehledu Nový kus nejsou a v projektu nemají panel předmětu`, () => {
    expect(newRig(NewPanel, { page: 'predmety' })).not.toContain('cm-new-item-cushionPanel');
    const r = rig('lavice');
    const pick = r.panel(r.c().boards.find((x) => x.gen === 'kit:backrest') as Board, 'front');
    const it2 = pickedItem(r.s.model, pick) as Item;
    r.s.selection.setKinds({ itemIds: [it2.id] });
    expect(r.s.selection.sole('itemIds')).toBe(it2.id);
    expect(panelItem(r.s)).toBeNull();
  });
});
