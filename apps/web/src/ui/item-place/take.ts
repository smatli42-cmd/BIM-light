// Vzít panel, sedák nebo díl do ruky (maketa menu nábytku 3.5): míry panelu převezme od posledního, díl má míry šablony.
import {
  outerSide,
  sourceKey,
  sourceOf,
  templateFor,
  type BetweenPose,
  type Cabinet,
  type Face,
  type Item,
  type ItemParams,
} from '@bim-light/core';
import { selectEditorTool } from '../../session/cabinet-tools.ts';
import {
  panelDraft,
  patchPlaceTool,
  placeToolOf,
  setPanelDraft,
  setPlaceTool,
  type PlaceTool,
} from '../../session/item-place-tool.ts';
import type { Session } from '../../session/session.ts';
import { pickedBoard } from '../cabinet-menu/ctx.ts';
import { partTemplate } from './part-paths.ts';

export const PANEL = 'cushionPanel';

/** Zapne nástroj; tentýž podruhé ho odloží. */
export function take(s: Session, c: Cabinet, t: Omit<PlaceTool, 'angle'>) {
  const same = placeToolOf(c.id)?.tile === t.tile;
  selectEditorTool(s, c.id);
  if (!same) setPlaceTool(s, c.id, { ...t, angle: 0 });
}

/** Panel s mírou posledního; bez zvolené plochy ji určí kurzor nebo vybraná deska. */
export function takePanel(s: Session, c: Cabinet, face: Face | null, tile = 'calPanel') {
  const { params, materials } = panelDraft(s);
  take(s, c, {
    ...{ tile, template: PANEL, name: 'Čalouněný panel', params, face: face ?? pickedFace(c) },
    ...(materials && { materials }),
  });
}

/** Vnější strana vybrané desky. */
export function pickedFace(c: Cabinet): Face | null {
  const b = pickedBoard(c);
  const side = b && (b.orientation === 'flat' ? 'top' : outerSide(c, b));
  return b && side ? { host: { board: [c.id, b.id] }, side } : null;
}

/** Míry sedáku a opěráku z makety; vzor a potah má jako poslední panel. */
export const SEAT: ItemParams = { height: 450, thickness: 60 };
const BACK: ItemParams = { height: 600, thickness: 60 };

export function takeSeat(s: Session, c: Cabinet, tile: string, pose: BetweenPose) {
  const { params, materials } = panelDraft(s);
  take(s, c, {
    ...{ tile, template: PANEL, pose, face: null },
    name: pose === 'seat' ? 'Sedák mezi skříně' : 'Opěrák mezi skříně',
    params: {
      ...(params['pattern'] !== undefined && { pattern: params['pattern'] }),
      ...(pose === 'seat' ? SEAT : BACK),
    },
    ...(materials && { materials }),
  });
}

/** Díl ze šablony projektu, vestavěné šablony nebo vzoru knihovny. */
export function takePart(s: Session, c: Cabinet, template: string, tile = `dil:${template}`) {
  const source = sourceOf(s.model, template);
  const name = source ? templateFor(s.model, source).name : partTemplate(s.model, template)?.name;
  take(s, c, { tile, template, name: name ?? 'Díl', params: {}, face: pickedFace(c) });
}

/** Vybraný kus zpátky do ruky: další klik ho přesune na jiné místo, desku nebo skříň. */
export function takeAgain(s: Session, c: Cabinet, it: Item) {
  const type = s.model.itemTypes[it.typeId];
  if (!type) return;
  const mount = it.mount;
  selectEditorTool(s, c.id);
  setPlaceTool(s, c.id, {
    ...{ tile: '', template: sourceKey(type.source), name: 'Přesunout jinam', params: it.params },
    ...{ face: null, moving: it.id, angle: mount?.kind === 'face' ? mount.angle : 0 },
    ...(mount?.kind === 'between' && { pose: mount.pose }),
  });
}

/** Změna míry nebo vzoru panelu v ruce i pro další kus. */
export function draftPanel(s: Session, c: Cabinet, params: ItemParams) {
  const next = { ...panelDraft(s).params, ...params };
  setPanelDraft(s, { params: next });
  if (placeToolOf(c.id)?.template === PANEL && !placeToolOf(c.id)?.pose)
    patchPlaceTool(s, c.id, { params: next });
}
