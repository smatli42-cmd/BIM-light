// Cíle čel, vzhledu, úchytek a vestavěných spotřebičů: působí na vybranou přihrádku nebo vybrané čelo. Bez výběru se
// otevře stránka skupiny, kde se přihrádka vybere klikem do obrázku.
import {
  handleRequest,
  type CabinetHandleKind,
  type DoorOverlay,
  type ItemTemplateId,
} from '@bim-light/core';
import { openMenuPage, setMenuTab } from '../../session/cabinet-menu.ts';
import { each } from '../cabinet-editor/editor-actions.ts';
import type { GroupId, PageId } from './catalog.ts';
import { frontsAt, type FrontAt } from './ctx.ts';
import { openGroup } from './open.ts';
import type { Ctx, Target, Targets } from './targets.ts';

const corpus = ({ c }: Ctx) => !!c.corpus;

/** Změna vybraných polí čel jako jeden krok Zpět; bez výběru stránka skupiny. */
const onFront = (group: GroupId, label: string, run: (x: Ctx, at: FrontAt) => void): Target => ({
  can: corpus,
  run: (x) => {
    const at = frontsAt(x.c);
    if (!at) return openGroup(x.s, x.c, group);
    each(
      x.s,
      label,
      at.map((f) => f.path),
      (path) => run(x, at.find((f) => f.path === path) as FrontAt),
    );
  },
});

/** Obsah pole: přihrádka cabinet.setSpace, nezávislé čelo cabinet.setFront. */
function setFront({ s, c }: Ctx, at: FrontAt, patch: Record<string, unknown>) {
  const p = { cabinetId: c.id, path: at.path, ...patch };
  if (at.fronts) s.run('cabinet.setFront', p);
  else s.run('cabinet.setSpace', p);
}
const front = (patch: Record<string, unknown>) => onFront('cela', 'Čela', (x, at) => setFront(x, at, patch));
const overlay = (v: DoorOverlay) =>
  onFront('vzhled', 'Usazení dvířek', (x, at) => setFront(x, at, { overlay: v }));
const handle = (kind: CabinetHandleKind | null) =>
  onFront('uchytky', 'Úchytka', (x, at) => setFront(x, at, { handle: kind ? handleRequest(kind) : null }));

const style = (template: string | null) =>
  onFront('vzhled', 'Styl čela', ({ s, c }, at) =>
    s.run('cabinet.setFrontStyle', {
      ...{ cabinetId: c.id, path: at.path },
      ...(template ? { template } : { styleId: null }),
      ...(at.fronts && { fronts: true }),
    }),
  );

/** Místo úchytky na čele: přihrádka má pole ve skupině, nezávislé čelo ve svých vlastnostech. */
const handlePlace: Target = {
  can: corpus,
  run: ({ s, c }) => (frontsAt(c)?.[0]?.fronts ? setMenuTab(s, c, 'nastavit') : openGroup(s, c, 'uchytky')),
};

const page = (id: PageId): Target => ({
  can: corpus,
  run: ({ s, c }) => openMenuPage(s, c, id, 'pridat'),
});
const appliance = (template: ItemTemplateId) =>
  onFront('vestavby', 'Spotřebič', ({ s, c }, at) =>
    s.run('item.place', { template, mount: { kind: 'slot', cabinetId: c.id, path: at.path } }),
  );

/** Rozdělit jen dvířka nad sebou (rows) nebo vedle sebe (cols): spára v čele bez desky. */
export const splitFront = (dir: 'rows' | 'cols') =>
  onFront('cela', 'Rozdělit jen dvířka', ({ s, c }, at) => {
    const p = { cabinetId: c.id, path: at.path, dir };
    if (at.fronts) s.run('cabinet.splitFront', p);
    else s.run('cabinet.splitSpace', { ...p, count: 2, frontOnly: true });
  });

export const FRONT_TARGETS: Targets = {
  dvL: front({ front: 'door', hinge: 'left' }),
  dvP: front({ front: 'door', hinge: 'right' }),
  dvPar: front({ front: 'doors' }),
  zasuvky: front({ front: 'drawers' }),
  vypln: front({ front: 'filler' }),
  otevrena: front({ front: 'none' }),
  integr: front({ front: 'integrated' }),
  jenDv: splitFront('rows'),
  nezavis: page('cela'),
  posuvne: page('posuvne'),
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
  uch_bez: handle(null),
  uchSvis: handlePlace,
  uchNah: handlePlace,
  uchStr: handlePlace,
  uchDol: handlePlace,
  trouba: appliance('oven'),
  mikro: appliance('microwave'),
  kompakt: appliance('compactOven'),
  ohrev: appliance('warmingDrawer'),
  kavovar: appliance('coffeeMachine'),
  lednice: appliance('fridge'),
  mycka: appliance('dishwasher'),
};
