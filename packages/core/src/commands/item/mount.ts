// Uložení kusu z příkazu (navrh-jednotny-predmet, etapa J1): item.place a item.update s parametrem `mount` –
// volně, v přihrádce skříně (S2), nebo na ploše pracovní desky, desky stolu či dílce. Plocha bez hostitele =
// ta pod kusem (klik ji vybere jednou, Rozhodl Code 4); kus mimo plochu je chyba příkazu (Rozhodl Code 6).
import { insideRing } from '../../covering/clip-line.ts';
import { faceFrame, faceMountAt, facePose, faceUnder, itemCentre } from '../../item/face-frame.ts';
import { hangsUnder } from '../../item/place-default.ts';
import { MOUNT_SIDES, type FaceHost, type FaceMount, type MountSide } from '../../item/mount-types.ts';
import type { Item } from '../../item/types.ts';
import { typeTemplate } from '../../item/template-for.ts';
import type { ItemMountKind } from '../../item-template/custom-types.ts';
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
  | {
      readonly kind: 'face';
      readonly side?: MountSide;
      readonly host?: FaceHost;
      /** Střed kusu v soustavě plochy (s `host`; místo bodu point – klik v editoru stolu, AI). */
      readonly u?: number;
      readonly v?: number;
      readonly angle?: number;
    };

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
    '{ kind: "face", side?: "top" | "bottom", host?, u?, v?, angle? } na ploše – top = stojí na desce (dřez, ' +
    'mikrovlnka, průchodka), bottom = visí pod dílcem (vestavná digestoř pod horní skříňkou, zásuvka a žlab ' +
    'pod deskou stolu – u nich je bottom výchozí); u, v = střed kusu v soustavě plochy (mm od rohu dílce, ' +
    'u po délce, v po šířce; s host, místo point), angle = natočení v ploše; poloha a výška se pak řídí plochou; ' +
    'side = vnější svislý líc boku, zad nebo čela skříně (host board povinný; u po délce dílce, v = výška ' +
    'středu kusu od spodní hrany dílce; kus zády k dílci, díl výřez za zády se vyřízne do dílce – zásuvka v boku)',
  oneOf: [
    S.object({ kind: S.enumOf(['free'], 'volně') }, ['kind']),
    S.object({ kind: S.enumOf(['slot'], 'v přihrádce'), cabinetId: S.id, path: HOST_PATH_SCHEMA }, [
      'kind',
      'cabinetId',
    ]),
    S.object(
      {
        kind: S.enumOf(['face'], 'na ploše'),
        side: S.enumOf(MOUNT_SIDES, 'líc: top (výchozí) / bottom / side'),
        host: FACE_HOST_SCHEMA,
        u: S.number('střed kusu v ploše po délce (mm), s host'),
        v: S.number('střed kusu v ploše po šířce (mm), s host'),
        angle: S.number('natočení kusu v ploše (°), výchozí 0'),
      },
      ['kind'],
    ),
  ],
};

const SIDE_NAMES: Readonly<Record<MountSide, string>> = {
  top: 'horní líc',
  bottom: 'spodní líc',
  side: 'svislý líc',
};

const hostError = (host: FaceHost, side: MountSide) =>
  `mount.host: ${JSON.stringify(host)} není ${side === 'side' ? 'svislý dílec skříně' : 'pracovní deska ani vodorovný dílec'}`;

/** Uložení na ploše pro kus v jeho dnešní poloze; plocha neexistuje nebo kus leží mimo = chyba. */
export function faceMountFor(m: Model, it: Item, host: FaceHost, side: MountSide): FaceMount {
  if (!faceFrame(m, host, side)) fail('invalid-params', hostError(host, side));
  const mount = faceMountAt(m, it, host, side);
  if (!mount) fail('invalid', `Střed předmětu leží mimo plochu (${SIDE_NAMES[side]} hostitele)`);
  return fitted(m, it, mount);
}

/** Uložení, jehož poloha jde dopočítat; výřez přes hranu plochy = chyba (Rozhodl Code J3 2). */
function fitted(m: Model, it: Item, mount: FaceMount): FaceMount {
  if (facePose(m, it, mount)) return mount;
  const f = faceFrame(m, mount.host, mount.side);
  if (f && f.rings.some((r) => insideRing({ x: mount.u, y: mount.v }, r)))
    fail('invalid', 'Výřez předmětu by vyšel mimo plochu – posuň ho dál od hrany');
  return fail('invalid', `Střed předmětu leží mimo plochu (${SIDE_NAMES[mount.side]} hostitele)`);
}

type FaceParam = Extract<MountParam, { kind: 'face' }>;

/** Uložení ze zadaného středu v ploše (u, v). */
function atUv(m: Model, it: Item, p: FaceParam & { u: number; v: number }, side: MountSide): FaceMount {
  if (!p.host) fail('invalid-params', 'mount.u, v: střed v ploše potřebuje host');
  if (!faceFrame(m, p.host, side)) fail('invalid-params', hostError(p.host, side));
  const mount: FaceMount = { kind: 'face', host: p.host, side, u: p.u, v: p.v, angle: p.angle ?? 0 };
  return fitted(m, it, mount);
}

/** Kus na ploše: zadaný hostitel, nebo plocha pod středem kusu. */
function onFace(m: Model, it: Item, p: FaceParam): Model {
  const under = hangsUnder(m, it);
  const side = p.side ?? (under ? 'bottom' : 'top');
  if (p.u !== undefined || p.v !== undefined) {
    const { u, v } = p;
    if (u === undefined || v === undefined) return fail('invalid-params', 'mount.u, v: zadej obě souřadnice');
    const mount = atUv(m, it, { ...p, u, v }, side);
    return putItem(m, { ...it, ...facePose(m, it, mount), mount });
  }
  // Kus pod deskou visí pod plochou, na které by stál (Rozhodl Code J3 1).
  const look = under && side === 'bottom' ? 'top' : side;
  if (side === 'side' && !p.host)
    fail('invalid-params', 'mount.host: svislý líc potřebuje dílec { board: [skříň, dílec] }');
  const host =
    p.host ??
    faceUnder(m, it.storeyId, itemCentre(m, it), look) ??
    fail('invalid', `Pod předmětem není žádná plocha (${SIDE_NAMES[look]} pracovní desky nebo dílce)`);
  const mount = faceMountFor(m, it, host, side);
  return putItem(m, { ...it, ...facePose(m, it, mount), mount });
}

/** Druh uložení z parametru (navrh-jednotny-predmet 5.1: free / faceTop / faceBottom / faceSide / slot). */
const mountKind = (p: MountParam, side: MountSide): ItemMountKind =>
  p.kind === 'face' ? (side === 'side' ? 'faceSide' : side === 'bottom' ? 'faceBottom' : 'faceTop') : p.kind;

/** Vlastní šablona povoluje jen svá uložení (J6, Rozhodl Code J6 2); vestavěné šablony beze změny. */
function allowedMount(m: Model, it: Item, p: MountParam): void {
  const allowed = typeTemplate(m, itemTypeOf(m, it.typeId)).mounts;
  if (!allowed) return;
  const side = p.kind === 'face' ? (p.side ?? (hangsUnder(m, it) ? 'bottom' : 'top')) : 'top';
  const kind = mountKind(p, side);
  if (!allowed.includes(kind))
    fail(
      'invalid-params',
      `mount: šablona předmětu dovoluje jen uložení ${allowed.join(', ')} (zadáno ${kind})`,
    );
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
  allowedMount(m, it, p);
  const { mount: _old, ...free } = it;
  if (p.kind === 'face') return onFace(m, free, p);
  if (p.kind === 'free') return putItem(m, free);
  const type = itemTypeOf(m, it.typeId);
  const h = resolveHost(m, type, p, o.at, notes, o.except);
  return h ? putInHost(m, free, h, ctx) : putItem(m, free);
}
