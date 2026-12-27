// Seznam Projekt, varianta A „Strom podle druhu“ (navrh-obsah 1, 2): skupiny v pořadí dnešního programu, výkresy kusů
// po kusech. Čistá data z modelu; 3D pohled kusu je jen u svého kusu.
import {
  instancesOf,
  pieceDrawingName,
  pieceDrawingsOf,
  pieceViewRows,
  sameIds,
  SECTION_PURPOSES,
  storeysOf,
  type Id,
  type Model,
  type PieceDrawing,
  type Section,
} from '@bim-light/core';
import type { IconName } from '../icons/paths.ts';
import { PURPOSE_NAMES } from '../infobox/SectionFields.tsx';
import { inPiece, itemKey, type ListGroup, type ListItem } from './types.ts';

/** Výška podlaží v metrech: +3,000, −3,000, ±0. */
export function levelText(mm: number): string {
  if (!mm) return '±0';
  return `${mm > 0 ? '+' : '−'}${(Math.abs(mm) / 1000).toFixed(3).replace('.', ',')}`;
}

function storeys(m: Model, storeyId: Id): ListItem[] {
  const buildingId = m.storeys[storeyId]?.buildingId ?? '';
  return [...storeysOf(m, buildingId)].reverse().map((x) => ({
    ...{ key: itemKey('storey', x.id), kind: 'storey', id: x.id, icon: 'plan', name: x.name },
    ...{ full: `Půdorys ${x.name}`, note: levelText(x.elevation), testid: `open-storey-${x.name}` },
  }));
}

export const sectionIcon = (x: Section): IconName =>
  x.kind === 'section' ? 'section' : x.piece?.side === 'top' ? 'plan' : 'elevation';

/** Řezy nebo pohledy domu; jsou-li i jiné než stavební, jdou po účelech s mezinadpisy. */
function sections(m: Model, kind: Section['kind']): ListItem[] {
  const all = Object.values(m.sections).filter((x) => x.kind === kind && !x.piece);
  const of = (x: Section) => x.purpose ?? 'building';
  const mixed = all.some((x) => of(x) !== 'building');
  return SECTION_PURPOSES.flatMap((u) =>
    all
      .filter((x) => of(x) === u)

      .map((x): ListItem => ({
        ...{ key: itemKey('section', x.id), kind: 'section', id: x.id, icon: sectionIcon(x) },
        ...{ name: x.name, full: x.name, testid: `open-section-${x.name}`, inViews: !!x.inViews },
        ...(kind === 'elevation' && { mark: x.mark }),
        ...(mixed && { head: PURPOSE_NAMES[u] }),
      })),
  );
}

function piece(m: Model, d: PieceDrawing): ListGroup {
  const name = pieceDrawingName(m, d);
  const count = d.parts ? 1 : sameIds(m, d.targetId).length;
  const icon = (id: Id): IconName => {
    const x = m.sections[id];
    return x ? sectionIcon(x) : 'cube';
  };
  return {
    ...{ key: `piece:${d.id}`, title: name, icon: 'cabinet', drawingId: d.id },
    ...(count > 1 && { suffix: `${count}×` }),
    items: pieceViewRows(m, d).map((r) => ({
      ...{ key: itemKey(r.kind, r.id), kind: r.kind, id: r.id, icon: icon(r.id), inViews: r.inViews },
      ...{
        name: inPiece({ name, short: r.short }, r.name),
        full: r.name,
        testid: `piece-view-row-${r.short}`,
      },
      piece: { drawingId: d.id, name, short: r.short },
    })),
  };
}

const roomName = (m: Model, id: Id): string =>
  [m.rooms[id]?.number, m.rooms[id]?.name].filter(Boolean).join(' ');

const roomElevations = (m: Model): ListItem[] =>
  Object.values(m.roomElevations).map((x) => ({
    ...{ key: itemKey('roomElevation', x.id), kind: 'roomElevation', id: x.id, icon: 'tile-joints' },
    ...{ name: x.name, full: x.name, testid: `open-elevation-${x.name}`, inViews: !!x.inViews },
    words: roomName(m, x.roomId),
  }));

const views3d = (m: Model): ListItem[] =>
  Object.values(m.views3d)
    .filter((x) => !x.piece)
    .map((x) => ({
      ...{ key: itemKey('view3d', x.id), kind: 'view3d', id: x.id, icon: 'cube', name: x.name },
      ...{ full: x.name, testid: `open-3d-${x.name}`, inViews: !!x.inViews },
    }));

const schedules = (m: Model): ListItem[] =>
  Object.values(m.schedules).map((x) => ({
    ...{ key: itemKey('schedule', x.id), kind: 'schedule', id: x.id, icon: 'table', name: x.name },
    ...{ full: x.name, testid: `open-schedule-${x.name}` },
  }));

const groupTypes = (m: Model): ListItem[] =>
  Object.values(m.groupTypes)
    .sort((a, b) => a.name.localeCompare(b.name, 'cs'))
    .map((x) => ({
      ...{ key: itemKey('groupType', x.id), kind: 'groupType', id: x.id, icon: 'copy', name: x.name },
      ...{ full: x.name, note: `${instancesOf(m, x.id).length}×`, testid: `group-type-${x.name}` },
    }));

/** Je co obnovit: smazaný nebo ručně posunutý automatický pohled. */
export const canRestoreElevations = (m: Model): boolean =>
  m.elevationsAround.removed.length > 0 || Object.values(m.sections).some((x) => x.auto?.locked);

export function projectGroups(m: Model, storeyId: Id): ListGroup[] {
  return [
    { key: 'storeys', title: 'Podlaží', items: storeys(m, storeyId) },
    { key: 'sections', title: 'Řezy', items: sections(m, 'section') },
    {
      ...{ key: 'elevations', title: 'Pohledy', items: sections(m, 'elevation') },
      keep: canRestoreElevations(m),
    },
    {
      ...{ key: 'pieces', title: 'Výkresy kusů', items: [] },
      groups: pieceDrawingsOf(m).map((d) => piece(m, d)),
    },
    { key: 'rooms', title: 'Výkresy obkladu', items: roomElevations(m) },
    { key: '3d', title: '3D', items: views3d(m) },
    { key: 'schedules', title: 'Výkazy', items: schedules(m), keep: true },
    { key: 'groups', title: 'Skupiny prvků', items: groupTypes(m) },
  ];
}
