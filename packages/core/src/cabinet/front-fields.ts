// Pole čel skříně pohromadě (maketa-menu-nabytku, etapa 5): čela přihrádek, nebo vlastní mřížka nezávislých čel, a skutečné
// výšky čel zásuvek v milimetrech. Panel a příkazy pro celou skříň a sestavu berou pole odsud.
import type { GridPath, GridRect } from '../panel-grid/types.ts';
import type { Thick } from './corpus.ts';
import { drawerSlots } from './drawers.ts';
import { hasFront, laidFronts, type FrontCell } from './front-grid.ts';
import { roleThickness } from './roles.ts';
import { spaceFronts, spacesOf } from './spaces.ts';
import type { Cabinet } from './types.ts';

export interface FrontField {
  readonly path: GridPath;
  /** Pole vlastní mřížky čel (`cabinet.fronts`), ne přihrádka. */
  readonly fronts: boolean;
  readonly cell: FrontCell;
  /** Obrys čela na líci skříně. */
  readonly rect: GridRect;
}

/** Všechna pole čel skříně; za posuvnými dveřmi jen vnitřní zásuvky. */
export function frontFields(c: Cabinet): FrontField[] {
  const p = c.corpus;
  if (!p) return [];
  const t: Thick = (r) => roleThickness(c.roles, r);
  if (c.fronts && !c.sliding)
    return laidFronts(p, t('carcass'), c.fronts).panels.map((x) => ({
      ...{ path: x.path, fronts: true, cell: x.panel, rect: x.rect },
    }));
  const spaces = spacesOf(c);
  const y0 = hasFront(spaces) ? t('door') : 0;
  const { lay, fr } = spaceFronts({ p, t, y0, D: p.depth }, spaces);
  return lay.panels
    .map((x) => ({ path: x.path, fronts: false, cell: x.panel as FrontCell, rect: fr(x) }))
    .filter((x) => !c.sliding || x.cell.front === 'drawers');
}

/** Pole na cestě; null = dělení nebo cesta mimo. */
export const frontFieldAt = (c: Cabinet, path: GridPath, fronts = false): FrontField | null =>
  frontFields(c).find((x) => x.fronts === fronts && x.path.join() === path.join()) ?? null;

/** Má pole čelo, které nese styl a úchytku (dvířka, zásuvky)? */
export const isLookFront = (cell: Pick<FrontCell, 'front'>): boolean =>
  cell.front === 'door' || cell.front === 'doors' || cell.front === 'drawers';

/** Výšky čel zásuvek pole odspodu (mm, na desetiny). */
export const drawerFaceHeights = (f: FrontField): number[] =>
  f.cell.front === 'drawers'
    ? drawerSlots(f.cell, f.rect.z0, f.rect.z1).map((x) => Math.round(x.h * 10) / 10)
    : [];
