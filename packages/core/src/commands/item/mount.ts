// Uložení kusu z příkazu (navrh-jednotny-predmet, etapa J1): item.place a item.update s parametrem `mount` –
// volně, v přihrádce skříně (S2), nebo na ploše pracovní desky, desky stolu či dílce. Plocha bez hostitele =
// ta pod kusem (klik ji vybere jednou, Rozhodl Code 4); kus mimo plochu je chyba příkazu (Rozhodl Code 6).
import { faceFrame, faceMountAt, facePose, faceUnder, itemCentre } from '../../item/face-frame.ts';
import { MOUNT_SIDES, type FaceHost, type FaceMount, type MountSide } from '../../item/mount-types.ts';
import type { Item } from '../../item/types.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { HOST_PATH_SCHEMA, putInHost, resolveHost } from '../appliance/host.ts';
import { S, type JsonSchema } from '../schema.ts';
import { fail, type CommandContext } from '../types.ts';
import { itemTypeOf, putItem } from './shared.ts';

/** Uložení v parametrech příkazu. */
export type MountParam =
  | { readonly kind: 'free' }
  | { readonly kind: 'slot'; readonly cabinetId: Id; readonly path?: readonly number[] }
  | { readonly kind: 'face'; readonly side?: MountSide; readonly host?: FaceHost };

const FACE_HOST_SCHEMA: JsonSchema = {
  description:
    'hostitel plochy: { worktop: id pracovní desky } nebo { board: [id skříně / stolu, id dílce] } ' +
    '(vodorovný dílec, deska stolu je dílec table:top); chybí = plocha pod kusem v point',
  oneOf: [
    S.object({ worktop: S.id }, ['worktop']),
    S.object({ board: { type: 'array', items: { type: 'string' }, minItems: 2, maxItems: 2 } }, ['board']),
  ],
};

export const MOUNT_SCHEMA: JsonSchema = {
  description:
    'uložení kusu: { kind: "free" } volně; { kind: "slot", cabinetId, path? } spotřebič v přihrádce skříně; ' +
    '{ kind: "face", side?: "top" | "bottom", host? } na ploše – top = stojí na desce (dřez, mikrovlnka), ' +
    'bottom = visí pod dílcem (vestavná digestoř pod horní skříňkou); poloha a výška se pak řídí plochou',
  oneOf: [
    S.object({ kind: S.enumOf(['free'], 'volně') }, ['kind']),
    S.object({ kind: S.enumOf(['slot'], 'v přihrádce'), cabinetId: S.id, path: HOST_PATH_SCHEMA }, [
      'kind',
      'cabinetId',
    ]),
    S.object(
      {
        kind: S.enumOf(['face'], 'na ploše'),
        side: S.enumOf(MOUNT_SIDES, 'líc: top (výchozí) / bottom'),
        host: FACE_HOST_SCHEMA,
      },
      ['kind'],
    ),
  ],
};

const SIDE_NAMES: Readonly<Record<MountSide, string>> = { top: 'horní líc', bottom: 'spodní líc' };

/** Uložení na ploše pro kus v jeho dnešní poloze; plocha neexistuje nebo kus leží mimo = chyba. */
export function faceMountFor(m: Model, it: Item, host: FaceHost, side: MountSide): FaceMount {
  if (!faceFrame(m, host, side))
    fail('invalid-params', `mount.host: ${JSON.stringify(host)} není pracovní deska ani vodorovný dílec`);
  const mount = faceMountAt(m, it, host, side);
  if (!mount) fail('invalid', `Střed předmětu leží mimo plochu (${SIDE_NAMES[side]} hostitele)`);
  return mount;
}

/** Kus na ploše: zadaný hostitel, nebo plocha pod středem kusu. */
function onFace(m: Model, it: Item, p: Extract<MountParam, { kind: 'face' }>): Model {
  const side = p.side ?? 'top';
  const host =
    p.host ??
    faceUnder(m, it.storeyId, itemCentre(m, it), side) ??
    fail('invalid', `Pod předmětem není žádná plocha (${SIDE_NAMES[side]} pracovní desky nebo dílce)`);
  const mount = faceMountFor(m, it, host, side);
  return putItem(m, { ...it, ...facePose(m, it, mount), mount });
}

/** Bod pro výběr přihrádky (chybí = skříň bez volné přihrádky je chyba) a kus, který se nepočítá. */
export interface MountOpts {
  readonly at?: Vec2 | undefined;
  readonly except?: Id;
}

/** Kus s novým uložením (item.place / item.update); upozornění (skříň bez volné přihrádky) do `notes`. */
export function withMount(
  m: Model,
  it: Item,
  p: MountParam,
  ctx: CommandContext,
  notes: string[],
  o: MountOpts = {},
): Model {
  const { mount: _old, ...free } = it;
  if (p.kind === 'face') return onFace(m, free, p);
  if (p.kind === 'free') return putItem(m, free);
  const type = itemTypeOf(m, it.typeId);
  const h = resolveHost(m, type, p, o.at, notes, o.except);
  return h ? putInHost(m, free, h, ctx) : putItem(m, free);
}
