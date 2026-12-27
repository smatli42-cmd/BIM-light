// Vykreslený levý panel nábytku pro testy: skříň s příčkou, policemi, dvířky, zásuvkami a tyčí, nebo stůl;
// stav panelu = vybraná věc, záložka a stránka.
import { handleRequest, itemPickId, type Cabinet, type Id, type Item } from '@bim-light/core';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { pickBoard, pickSpaces } from '../session/cabinet-board.ts';
import { menuOf, openMenuPage, type MenuTab } from '../session/cabinet-menu.ts';
import { selectEditorTool } from '../session/cabinet-tools.ts';
import { Session } from '../session/session.ts';
import { byId, El, fire, ids } from './tiny-dom.ts';
import { setNewFurniture, type NewFurniture } from '../session/new-furniture.ts';
import type { MenuPanel as Panel } from '../ui/cabinet-menu/MenuPanel.tsx';
import type { NewPanel as Overview } from '../ui/cabinet-menu/new/NewPanel.tsx';

export type Picked =
  'nic' | 'prihradka' | 'zasuvky' | 'pricka' | 'police' | 'bok' | 'celo' | 'tyc' | 'panel' | 'dil' | 'mezi';

function wardrobe(s: Session): Id {
  const storeyId = Object.keys(s.model.storeys)[0] as Id;
  const size = { width: 2400, height: 2200, depth: 600, mark: 'A1', name: 'Šatní skříň' };
  const r = s.run('cabinet.create', { storeyId, point: { x: 0, y: 0 }, ...size });
  const cabinetId = (r.ok ? r.created[0] : '') as Id;
  s.run('cabinet.splitSpace', { cabinetId, path: [], dir: 'cols', count: 4 });
  s.run('cabinet.setSpace', {
    cabinetId,
    path: [0],
    front: 'doors',
    shelves: 2,
    handle: handleRequest('bar'),
  });
  s.run('cabinet.addInside', { cabinetId, kind: 'fixedShelf', point: { x: 900, z: 900 } });
  s.run('cabinet.setSpace', { cabinetId, path: [2], front: 'drawers', drawers: 3 });
  s.run('cabinet.addInside', { cabinetId, kind: 'rail', point: { x: 2100, z: 1000 } });
  return cabinetId;
}

/** Panel nebo madlo na levém boku, sedák v mezeře k další skříni; vrátí označení výběru. */
function placed(s: Session, id: Id, what: 'panel' | 'dil' | 'mezi'): string {
  const c = s.model.cabinets[id] as Cabinet;
  const side = c.boards.find((b) => b.orientation === 'side' && !b.gen?.startsWith('bar'));
  const face = { kind: 'face', host: { board: [id, side?.id] }, side: 'left', edges: { left: 50, top: 300 } };
  const next = () => {
    const at = { storeyId: c.storeyId, point: { x: 3300, y: 0 }, width: 800, height: 2200, depth: 600 };
    const r = s.run('cabinet.create', at);
    return r.ok ? r.created[0] : '';
  };
  const template = what === 'dil' ? 'handleBar' : 'cushionPanel';
  const mount = what === 'mezi' ? { kind: 'between', cabinets: [id, next()], level: 420 } : face;
  const r = s.run('item.place', { template, mount });
  const it = s.model.items[r.ok ? (r.created[0] as Id) : ''] as Item;
  return itemPickId(s.model, it) ?? '';
}

function table(s: Session): Id {
  const storeyId = Object.keys(s.model.storeys)[0] as Id;
  const size = { width: 1800, depth: 900, height: 750, shape: 'rect', base: 'frame' };
  const r = s.run('cabinet.createTable', { storeyId, point: { x: 0, y: 0 }, ...size, name: 'Stůl' });
  return (r.ok ? r.created[0] : '') as Id;
}

/** Kus ze šablony: lavice, pult, volná deska, police. */
const KITS = { lavice: 'bench', pult: 'counter', deska: 'top-supports', police: 'shelf-wall' } as const;
export type RigKind = 'skrin' | 'stul' | keyof typeof KITS;

function piece(s: Session, kind: RigKind): Id {
  if (kind === 'skrin') return wardrobe(s);
  if (kind === 'stul') return table(s);
  const storeyId = Object.keys(s.model.storeys)[0] as Id;
  const p = { template: KITS[kind], storeyId, point: { x: 0, y: 0 } };
  const r = s.run('cabinet.createFromTemplate', p);
  return (r.ok ? r.created[0] : '') as Id;
}

export function menuRig(MenuPanel: typeof Panel, kind: RigKind = 'skrin') {
  const s = new Session();
  const id = piece(s, kind);
  const c = () => s.model.cabinets[id] as Cabinet;
  const root = new El('div');
  const draw = () => act(() => render(<MenuPanel s={s} c={c()} />, root as never));
  const board = (test: (b: Cabinet['boards'][number]) => boolean) => c().boards.find(test)?.id ?? null;
  const pick = (what: Picked) => {
    selectEditorTool(s, id);
    pickBoard(s, id, null);
    if (what === 'prihradka') pickSpaces(s, id, [[1, 1]]);
    if (what === 'zasuvky') pickSpaces(s, id, [[2]]);
    if (what === 'pricka')
      pickBoard(
        s,
        id,
        board((b) => b.gen === 'bar:r:2'),
      );
    if (what === 'police')
      pickBoard(
        s,
        id,
        board((b) => b.role === 'shelfFixed'),
      );
    if (what === 'bok')
      pickBoard(
        s,
        id,
        board((b) => b.orientation === 'side' && !b.gen?.startsWith('bar')),
      );
    if (what === 'celo')
      pickBoard(
        s,
        id,
        board((b) => b.role === 'door'),
      );
    if (what === 'tyc') pickBoard(s, id, 'rail:3:t1');
    if (what === 'panel' || what === 'dil' || what === 'mezi') pickBoard(s, id, placed(s, id, what));
  };
  return {
    ...{ s, id, c, root, draw, pick },
    ids: () => ids(root),
    /** Vybere věc, otevře záložku a stránku a panel vykreslí. */
    show(what: Picked, tab: MenuTab, page: string | null = null) {
      pick(what);
      menuOf(c());
      openMenuPage(s, c(), page, tab);
      draw();
    },
    /** `keys` = držené klávesy ({ ctrlKey: true }). */
    click(testid: string, keys: Record<string, unknown> = {}) {
      fire(byId(root, testid), 'click', keys);
      draw();
    },
  };
}

/** Tlačítka přehledu „Nový kus nábytku“ na dané záložce nebo stránce. */
export function newRig(NewPanel: typeof Overview, state: Partial<NewFurniture>): string[] {
  const s = new Session();
  s.setTool('newFurniture');
  setNewFurniture(s, state);
  const root = new El('div');
  act(() => render(<NewPanel s={s} />, root as never));
  return ids(root);
}
