// Cíle čel, vzhledu, úchytek a vestavěných spotřebičů. Čela působí na vybranou přihrádku nebo vybrané čelo, bez výběru na
// celou skříň (pokyn uživatele 2026-12-27), vzhled a úchytky na rozsah „Použít na“ (look.ts).
import {
  drawerCount,
  frontFieldAt,
  type CabinetHandleKind,
  type DoorHinge,
  type DoorOverlay,
  type FrontCell,
  type HandleOrient,
  type HandlePlace,
  type ItemTemplateId,
} from '@bim-light/core';
import { adapts } from '../../session/appliance-fit.ts';
import { placeInSlot } from '../../session/assembly-tool.ts';
import { openMenuPage } from '../../session/cabinet-menu.ts';
import { each } from '../cabinet-editor/editor-actions.ts';
import type { PageId } from './catalog.ts';
import { allFronts, frontsAt, frontsWithoutSliding, spacesAt, type FrontAt } from './ctx.ts';
import { keepFrontPick } from './front-pick.ts';
import { independent } from './fronts-own.ts';
import { applyLook, cabinetLook, common, dropHandles, handleKey, setHandle } from './look.ts';
import { openGroup } from './open.ts';
import { stepFront } from './targets-step.ts';
import type { Ctx, Target, Targets } from './targets.ts';

export const PICK_FRONT = 'Klikněte v kresbě na přihrádku nebo na čelo, které má změna dostat.';
const corpus = ({ c }: Ctx) => !!c.corpus;

/** Obsah polí ve výběru. */
export const cellsAt = ({ c }: Ctx): FrontCell[] =>
  (frontsAt(c) ?? allFronts(c) ?? []).flatMap((at) => frontFieldAt(c, at.path, at.fronts)?.cell ?? []);
const every = (x: Ctx, test: (cell: FrontCell) => boolean) => {
  const cells = cellsAt(x);
  return cells.length > 0 && cells.every(test);
};

/** Vybraný je dílec, který čelo nemá. */
export function noFront({ s, c }: Ctx) {
  openGroup(s, c, 'cela');
  s.toast(PICK_FRONT);
}

/** Změna vybraných polí čel jako jeden krok Zpět; bez výběru celá skříň. `swap` = druh, který posuvné dveře sundá. */
const onFront = (
  label: string,
  run: (x: Ctx, at: FrontAt) => void,
  test?: (cell: FrontCell) => boolean,
  swap = false,
): Target => ({
  can: corpus,
  ...(test && { on: (x: Ctx) => every(x, test) }),
  run: (x) => {
    const at = swap ? frontsWithoutSliding(x.c) : (frontsAt(x.c) ?? allFronts(x.c));
    if (!at?.length) return noFront(x);
    const keep = keepFrontPick(x);
    each(
      x.s,
      label,
      at.map((f) => f.path),
      (path) => run(x, at.find((f) => f.path === path) as FrontAt),
    );
    keep(at);
  },
});

/** Obsah pole: přihrádka cabinet.setSpace, nezávislé čelo cabinet.setFront. */
export function setFront({ s, c }: Ctx, at: FrontAt, patch: Record<string, unknown>) {
  const p = { cabinetId: c.id, path: at.path, ...patch };
  if (at.fronts) s.run('cabinet.setFront', p);
  else s.run('cabinet.setSpace', p);
}
const front = (patch: Record<string, unknown>, test: (cell: FrontCell) => boolean) =>
  onFront('Čela', (x, at) => setFront(x, at, patch), test, patch['front'] !== 'drawers');

/** Ubere jednu z věcí, které má vybrané čelo; text = čelo žádnou nemá. */
const oneLess = (
  t: Target,
  count: (cell: FrontCell) => number,
  none: string,
  run: (x: Ctx) => void,
): Target => {
  const n = (x: Ctx) => Math.max(0, ...cellsAt(x).map(count));
  return {
    ...t,
    count: (x) => (t.on?.(x) ? n(x) : 0),
    less: (x) => (n(x) ? run(x) : x.s.toast(none)),
  };
};
const drawersOf = (cell: FrontCell) => (cell.front === 'drawers' ? drawerCount(cell) : 0);
const wingsOf = (cell: FrontCell) => (cell.front === 'doors' ? 2 : cell.front === 'door' ? 1 : 0);

/** Křídlo dvířek: Ctrl + klik jedno ubere (pár → jedna dvířka → otevřená). */
const doors = (t: Target) =>
  oneLess(
    t,
    wingsOf,
    'Ve výběru nejsou dvířka, není co ubrat.',
    onFront('Ubrat křídlo', (x, at) => {
      const cell = frontFieldAt(x.c, at.path, at.fronts)?.cell;
      const n = cell ? wingsOf(cell) : 0;
      if (n) setFront(x, at, { front: n > 1 ? 'door' : 'none' });
    }).run,
  );

/** Zásuvky po jedné (připomínka uživatele 2026-12-11 / 9): klik přidá jednu, ubraná poslední nechá přihrádku otevřenou. */
const drawersBy = (by: 1 | -1) =>
  onFront(
    by > 0 ? 'Zásuvka' : 'Ubrat zásuvku',
    (x, at) => {
      const cell = frontFieldAt(x.c, at.path, at.fronts)?.cell;
      const n = cell ? drawersOf(cell) : 0;
      if (by < 0) return void (n && setFront(x, at, n > 1 ? { drawers: n - 1 } : { front: 'none' }));
      // Z různých výšek jen srovná, počet zůstane.
      const same = cell?.front === 'drawers' && cell.drawerHeights ? n : n + 1;
      setFront(x, at, { front: 'drawers', drawers: same, drawerHeights: null });
    },
    (cell) => cell.front === 'drawers' && !cell.drawerHeights,
  );
const drawers = (t: Target) =>
  oneLess(t, drawersOf, 'Ve výběru nejsou zásuvky, není co ubrat.', drawersBy(-1).run);

/** Zásuvky různé: spodní vysoká, ostatní nízké; počet zůstane. Už různé výšky (třeba zapsané v mm) klik nemění. */
const uneven: Target = onFront(
  'Zásuvky různé',
  (x, at) => {
    const cell = frontFieldAt(x.c, at.path, at.fronts)?.cell;
    if (cell?.front === 'drawers' && cell.drawerHeights) return;
    const n = cell?.front === 'drawers' ? Math.max(2, drawerCount(cell)) : 3;
    const drawerHeights = Array.from({ length: n }, (_, i) => (i ? 1 : 2.2));
    setFront(x, at, { front: 'drawers', drawerHeights });
  },
  (cell) => cell.front === 'drawers' && !!cell.drawerHeights,
);

const look = (label: string, patch: Record<string, unknown>, on: (x: Ctx) => boolean): Target => ({
  can: corpus,
  on,
  run: (x) => void applyLook(cabinetLook(x), label, patch),
});
const overlay = (v: DoorOverlay) =>
  look(
    'Usazení dvířek',
    { overlay: v },
    (x) => common(cabinetLook(x), (f) => f.cell.overlay ?? 'full') === v,
  );
const handle = (kind: CabinetHandleKind | 'none'): Target => ({
  can: corpus,
  on: (x) => {
    const l = cabinetLook(x);
    return common(l, (f) => handleKey(l, f)) === kind;
  },
  run: (x) => void setHandle(cabinetLook(x), kind),
  less: (x) => void dropHandles(cabinetLook(x)),
});

/** Styl ze šablony; null = hladké čelo. */
const style = (template: string | null): Target =>
  look('Styl čela', template ? { template } : { styleId: null }, (x) => {
    const id = common(cabinetLook(x), (f) => f.cell.styleId ?? (f.cell.glazing ? 'glazing' : null));
    if (id === undefined) return false;
    if (!id) return !template;
    const own = Object.values(x.s.model.frontStyles).find((q) => q.source?.itemId === (template ?? 'hladke'));
    return own?.id === id;
  });

/** Místo úchytky na čele: svisle u boku, nebo vodorovně nahoře, uprostřed a dole. */
const handleAt = (orient: HandleOrient, place: HandlePlace | null): Target =>
  look('Místo úchytky', { orient, ...(place && { place }) }, (x) => {
    const l = cabinetLook(x);
    if (orient === 'vertical') return common(l, (f) => f.cell.handle?.orient) === orient;
    return common(l, (f) => `${f.cell.handle?.orient}/${f.cell.handle?.place}`) === `${orient}/${place}`;
  });

const page = (id: PageId, on?: (x: Ctx) => boolean): Target => ({
  can: corpus,
  ...(on && { on }),
  run: ({ s, c }) => openMenuPage(s, c, id, 'pridat'),
});
const appliance = (template: ItemTemplateId): Target => ({
  can: corpus,
  run: ({ s, c }) => {
    const paths = spacesAt(c);
    // Spodní skříňka se jednomu spotřebiči přizpůsobí i bez vybrané přihrádky.
    if ((paths?.length ?? 0) < 2 && adapts(s, c.id, template, paths?.[0])) {
      if (!placeInSlot(s, c.id, template)) openGroup(s, c, 'vestavby');
      return;
    }
    if (!paths) return openGroup(s, c, 'vestavby');
    each(s, 'Spotřebič', paths, (path) =>
      s.run('item.place', { template, mount: { kind: 'slot', cabinetId: c.id, path } }),
    );
  },
});

/** Rozdělit jen dvířka nad sebou (rows) nebo vedle sebe (cols): spára v čele bez desky. */
export const splitFront = (dir: 'rows' | 'cols') =>
  onFront('Rozdělit jen dvířka', ({ s, c }, at) => {
    const p = { cabinetId: c.id, path: at.path, dir };
    if (at.fronts) s.run('cabinet.splitFront', p);
    else s.run('cabinet.splitSpace', { ...p, count: 2, frontOnly: true });
  });

const door = (side: DoorHinge) =>
  front({ front: 'door', hinge: side }, (q) => q.front === 'door' && (q.hinge ?? 'left') === side);

export const FRONT_TARGETS: Targets = {
  dvL: doors(door('left')),
  dvP: doors(door('right')),
  vyklop: doors(door('top')),
  sklop: doors(door('bottom')),
  dvPar: doors(front({ front: 'doors' }, (q) => q.front === 'doors')),
  zasuvky: drawers(drawersBy(1)),
  zasNest: drawers(uneven),
  vypln: front({ front: 'filler' }, (q) => q.front === 'filler'),
  otevrena: front({ front: 'none' }, (q) => q.front === 'none'),
  integr: front({ front: 'integrated' }, (q) => q.front === 'integrated'),
  jenDv: stepFront(splitFront('rows'), noFront),
  nezavis: { can: corpus, on: ({ c }) => !!c.fronts, run: ({ s, c }) => independent(s, c, !c.fronts) },
  posuvne: page('posuvne', ({ c }) => !!c.sliding),
  st_hladke: style(null),
  st_ramova: style('ramove-dub'),
  st_cep: style('ramove-cep'),
  st_sklo: style('ramove-sklo'),
  st_lamely: style('ramove-lamely'),
  st_celosklo: style('celosklenene'),
  pantN: overlay('full'),
  pantP: overlay('half'),
  pantV: overlay('inset'),
  uch_madlo: handle('bar'),
  uch_knoflik: handle('knob'),
  uch_lista: handle('edge'),
  uch_tlacny: handle('push'),
  uch_bez: handle('none'),
  uchSvis: handleAt('vertical', null),
  uchNah: handleAt('horizontal', 'top'),
  uchStr: handleAt('horizontal', 'middle'),
  uchDol: handleAt('horizontal', 'bottom'),
  trouba: appliance('oven'),
  mikro: appliance('microwave'),
  kompakt: appliance('compactOven'),
  ohrev: appliance('warmingDrawer'),
  kavovar: appliance('coffeeMachine'),
  lednice: appliance('fridge'),
  mycka: appliance('dishwasher'),
};
