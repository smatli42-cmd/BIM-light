// Nabídky na pravé tlačítko (katalog kreslení 5 [R]; pravidla-interakce: kóty 6, Výběr).
import {
  allWalls,
  connectionsOf,
  endToType,
  findWall,
  openingsTitle,
  type Id,
  type PathEnd,
  sidesFor,
  type Vec2,
  type WallFace,
} from '@bim-light/core';
import { openDimensionSettings } from '../../../session/dimension-settings-dialog.ts';
import type { Session } from '../../../session/session.ts';
import type { MenuItem } from '../../../session/ui-state.ts';
import type { PermDimView } from '../../hits.ts';
import type { Mode } from '../../mode.ts';
import type { PointerInfo } from '../../types.ts';
import { editText } from '../../value-edit.ts';
import { AddPointMode, OffsetMode } from './wall-modes.ts';
import { tempItems } from './temp-menu.ts';
import { dimItems } from './dim-items.ts';
import { arcDimItems, straightenItems, wholeWallItems } from './wall-items.ts';

export { tempMenu } from './temp-menu.ts';

type SetMode = (m: Mode) => void;

function open(s: Session, title: string, at: Vec2, items: MenuItem[]) {
  s.menu = { title, at, items };
}

export function dimMenu(s: Session, view: PermDimView, at: Vec2) {
  const d = view.dim;
  const del = s.selection.dims.includes(d.id) ? s.selection.dims : [d.id];
  const items: MenuItem[] = [
    {
      label: d.locked ? 'Odemknout' : 'Zamknout',
      action: () => s.run('dimension.setLocked', { dimensionId: d.id, locked: !d.locked }),
    },
  ];
  const own = dimItems(s, [d.id]);
  const side = own.filter((i) => ['ungroup', 'equalize', 'flip'].includes(i.id));
  items.push(...side);
  items.push({ label: 'Přepsat text kóty', action: () => editText(s, view) });
  items.push(...own.filter((i) => !side.includes(i)));
  items.push({ label: 'Kótovací styl…', action: () => openDimensionSettings(s) });
  items.push({ label: 'Smazat kótu', action: () => s.run('dimension.delete', { dimensionIds: del }) });
  open(s, 'Kóta', at, items);
}

export function nodeMenu(s: Session, wallId: Id, end: PathEnd, at: Vec2) {
  open(s, 'Uzel', at, [
    {
      label: 'Odpojit roh',
      action: () => {
        if (s.run('wall.disconnect', { wallId, end }).ok) s.toast('Roh odpojen. Stěna má vlastní konec.');
      },
    },
    ...joinItem(s, wallId, end),
    { label: 'Smazat uzel', action: () => s.run('wall.deleteNode', { wallId, end }) },
  ]);
}

/** Přepínač „nespojovat“ napojeného konce (plán stěn Z2, jako Disallow Join). */
function joinItem(s: Session, wallId: Id, end: PathEnd): MenuItem[] {
  const here = connectionsOf(s.model, wallId).filter((c) => sidesFor(c, wallId).own.at === endToType(end));
  if (here.length === 0) return [];
  const off = here.some((c) => c.noJoin);
  return [
    {
      label: off ? 'Spojovat (vyčistit roh)' : 'Nespojovat',
      action: () => s.run('wall.setJoin', { wallId, end, join: off }),
    },
  ];
}

export function edgeMenu(s: Session, wallId: Id, face: WallFace, p: PointerInfo, setMode: SetMode) {
  open(s, 'Hrana (líc)', p.screen, [
    { label: 'Odsadit', action: () => setMode(new OffsetMode(s, wallId, face, p, false)) },
    { label: 'Přidat bod', action: () => setMode(new AddPointMode(s, wallId, p)) },
  ]);
}

export function wallMenu(s: Session, wallId: Id, at: Vec2) {
  const n = s.selection.walls.length;
  const cmd = (label: string, tool: Parameters<Session['setTool']>[0]) => ({
    label,
    action: () => s.setTool(tool),
  });
  open(s, n > 1 ? `Stěna (${n} vybraných)` : 'Stěna', at, [
    {
      label: 'Vybrat stejný typ',
      action: () => {
        const type = findWall(s.model, wallId)?.typeId;
        s.selection.only(
          'wallIds',
          allWalls(s.model)
            .filter((w) => w.typeId === type && w.storeyId === s.storeyId)
            .map((w) => w.id),
        );
      },
    },
    cmd('Přesunout (M)', 'move'),
    cmd('Kopírovat (K)', 'copy'),
    cmd('Otočit (R)', 'rotate'),
    cmd('Zrcadlit (F)', 'mirror'),
    cmd('Pole (P)', 'array'),
    ...wholeWallItems(s, wallId),
    ...(straightenItems(s, [wallId]).length ? straightenItems(s, s.selection.walls) : []),
    ...arcDimItems(s, wallId),
    ...tempItems(s),
    // Celý výběr (i trámy a desky skupiny), stejně jako Del (skupiny-rozbor chyba 5).
    { label: 'Smazat (Del)', action: () => s.run('selection.delete', s.selection.byKind()) },
  ]);
}

/** Nabídka otvoru (plán stěn Z4). */
export function openingMenu(s: Session, openingId: Id, at: Vec2) {
  const ids = s.selection.openings.includes(openingId) ? s.selection.openings : [openingId];
  const hostId = s.model.openings[openingId]?.hostId;
  const cmd = (label: string, tool: Parameters<Session['setTool']>[0]) => ({
    label,
    action: () => s.setTool(tool),
  });
  const ops = ids.map((id) => s.model.openings[id]).filter((o) => !!o);
  const name = openingsTitle(s.model, ops);
  open(s, ids.length > 1 ? `${name} (${ids.length} vybraných)` : name, at, [
    cmd('Přesunout (M)', 'move'),
    cmd('Kopírovat (K)', 'copy'),
    cmd('Zrcadlit (F)', 'mirror'),
    ...(hostId ? [...wholeWallItems(s, hostId)] : []),
    ...tempItems(s),
    { label: 'Smazat otvor (Del)', action: () => s.run('opening.delete', { openingIds: ids }) },
  ]);
}
