// Povrchy místností ukázkového domu (prvky stavby 9): přesunuto z house.ts (základ 33).
import type { Id } from '../ids/index.ts';
import { originSnaps } from '../room-elevation/origin-snaps.ts';
import { elevationPanels } from '../room-elevation/panels.ts';
import { showerNiche } from './niche.ts';
import type { SampleContext } from './types.ts';

/**
 * Povrchy místnosti (prvky stavby 9): koupelna obklad do 1,50 m a dlažba na střed, kuchyně dlažba
 * s počátkem spárořezu posunutým o půl dlaždice (bez úzkých řezů u stěn) a kazetovým podhledem 600 × 600
 * (rastr na střed), pokoje sokl a vinyl;
 * koupelna má výkres obkladu (rozvinutý pohled) a stěna A (sprcha) vlastní zóny – obklad až ke stropu,
 * stěna B kout sprchy (svislé dělení, obklad do stropu u rohu) s nikou, stěna C tři pole (prostřední za
 * skříní bez obkladu), stěna s oknem počátek spárořezu na ose okna.
 */
export function coverings(c: SampleContext, roomId: Id, name: string) {
  const wet = name === 'Koupelna';
  const tiled = wet || name === 'Kuchyně';
  const zones = wet
    ? [
        { typeId: 'cov-tiling-300x600', top: 1500 },
        { typeId: 'cov-paint-white', top: null },
      ]
    : [
        { typeId: 'cov-skirting-tiles', top: 80 },
        { typeId: 'cov-paint-white', top: null },
      ];
  c.run('covering.setZones', { roomId, zones });
  const floor = tiled ? 'cov-floor-tiles-600' : 'cov-vinyl-oak';
  c.run('covering.assign', { roomId, place: 'floor', typeId: floor });
  const ceiling = wet ? 'cov-ceiling-sdk' : name === 'Kuchyně' ? 'cov-ceiling-grid-600' : 'cov-paint-white';
  c.run('covering.assign', { roomId, place: 'ceiling', typeId: ceiling });
  if (name === 'Kuchyně') c.run('covering.setOrigin', { roomId, place: 'floor', offset: { x: 300, y: 0 } });
  // Výkres obkladu koupelny (rozvinutý pohled, Obsah → Projekt → Výkresy obkladu).
  if (!wet) return;
  c.run('roomElevation.create', { roomId });
  const room = c.model.rooms[roomId];
  const a = room && elevationPanels(c.model, room, null, 25).find((p) => p.wallId);
  const shower = { roomId, wallId: a?.wallId, side: a?.side, index: 1, typeId: 'cov-tiling-300x600' };
  if (a?.wallId) c.run('covering.setZone', shower);
  originOnWindowAxis(c, roomId);
  showerCorner(c, roomId);
  cabinetGap(c, roomId);
  // Krok D 2026-12-07: nika uprostřed obvodové stěny D (boky, nadpraží, parapet i dno v obkladu a výměře);
  // ne u rohu: posun sousední stěny by ji vytlačil ze zkrácené stěny.
  showerNiche(c, roomId, 3, 1450);
}

/**
 * Krok C připomínek 2026-12-07: kout sprchy pokračuje za roh – na stěně B svislé dělení, prvních 900 mm
 * od rohu se sprchou obklad až ke stropu (plocha přes zóny, navázaná na začátek líce).
 */
function showerCorner(c: SampleContext, roomId: Id) {
  const room = c.model.rooms[roomId];
  const b = room && elevationPanels(c.model, room, null, 25).filter((p) => p.wallId)[1];
  if (!b?.wallId || !b.side) return;
  const face = { roomId, wallId: b.wallId, side: b.side };
  c.run('covering.addRegion', { ...face, u0: 0, u1: 900, typeId: 'cov-tiling-300x600' });
}

/**
 * Dělení ploch (etapa D1): stěna C rozdělená na tři pole, prostřední za vestavěnou skříní zůstane bez
 * obkladu (malba) – stejné příkazy jako Dělit › n × m a typ dílu v info boxu.
 */
function cabinetGap(c: SampleContext, roomId: Id) {
  const room = c.model.rooms[roomId];
  const w = room && elevationPanels(c.model, room, null, 25).filter((p) => p.wallId)[2];
  if (!w?.wallId || !w.side) return;
  const face = { roomId, surface: `${w.wallId}:${w.side}` };
  const created = c.run('covering.divideGrid', { ...face, zone: 0, cols: 3, rows: 1 });
  const middle = created.filter((id) => id.startsWith('p'))[1];
  if (middle) c.run('covering.setPart', { ...face, partId: middle, typeId: 'cov-paint-white' });
}

/**
 * Krok B připomínek 2026-12-07: stěna koupelny s oknem má počátek spárořezu na ose okna nad hranou obkladu
 * (dotaz covering.originPoints → covering.setOrigin s at), jak ho obkladač zarovná podle okna.
 */
function originOnWindowAxis(c: SampleContext, roomId: Id) {
  const room = c.model.rooms[roomId];
  const p =
    room &&
    elevationPanels(c.model, room, null, 25).find((x) => x.wallId && x.openings.some((o) => o.v0 > 500));
  if (!room || !p?.wallId || !p.side) return;
  const axis = originSnaps(room, p).u.find((x) => x.label === 'osa otvoru');
  if (axis)
    c.run('covering.setOrigin', {
      roomId,
      place: 'wall',
      wallId: p.wallId,
      side: p.side,
      at: { x: axis.value, y: 0 },
    });
}
