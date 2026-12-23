// Výčty IFC 4 pro okna a dveře (katalog okna-dveře 26): otevírání pole (IfcWindowPanelOperationEnum),
// otevírání dveří (IfcDoorTypeOperationEnum) a členění okna (IfcWindowTypePartitioningEnum) z mřížky polí.
import { panelsOf, viewedType, type GridPanel, type WindowType } from '@bim-light/core';

/** Otevírání pole → IfcWindowPanelOperationEnum. */
export function panelOperation(p: GridPanel): string {
  const hand = p.hinge === 'left' ? 'LEFTHAND' : 'RIGHTHAND';
  switch (p.op) {
    case 'turn':
      return `SIDEHUNG${hand}`;
    case 'tilt-turn':
      return `TILTANDTURN${hand}`;
    case 'tilt':
      return 'BOTTOMHUNG';
    case 'top-hung':
      return 'TOPHUNG';
    case 'pivot':
      return 'PIVOTHORIZONTAL';
    case 'slide':
    case 'lift-slide':
      return 'SLIDINGHORIZONTAL';
    case 'fixed':
    case 'fixed-sash':
      return 'FIXEDCASEMENT';
    default:
      return 'OTHEROPERATION';
  }
}

/** IfcDoorTypeOperationEnum podle dveřních polí; `mirror` = zrcadlená instance (levé ↔ pravé). */
export function doorOperation(t: WindowType, mirror = false): string {
  const doors = panelsOf(viewedType(t, mirror).grid).filter(
    (p) => p.op === 'door' || p.op === 'door-slide' || p.op === 'lift-slide',
  );
  if (doors.length === 2 && doors.every((d) => d.op === 'door')) return 'DOUBLE_DOOR_SINGLE_SWING';
  const d = doors[0];
  if (!d) return 'NOTDEFINED';
  if (d.op !== 'door') return d.hinge === 'left' ? 'SLIDING_TO_LEFT' : 'SLIDING_TO_RIGHT';
  return d.hinge === 'left' ? 'SINGLE_SWING_LEFT' : 'SINGLE_SWING_RIGHT';
}

export function partitioning(t: WindowType): string {
  const n = panelsOf(t.grid).length;
  if (n === 1) return 'SINGLE_PANEL';
  const dir = t.grid.kind === 'split' ? (t.grid.dir === 'cols' ? 'VERTICAL' : 'HORIZONTAL') : '';
  if (n === 2 && dir) return `DOUBLE_PANEL_${dir}`;
  if (n === 3 && dir) return `TRIPLE_PANEL_${dir}`;
  return 'USERDEFINED';
}
