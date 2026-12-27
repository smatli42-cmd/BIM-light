// Tvar parametru `mount` příkazů item.place, item.update a item.array: volně, v přihrádce, na ploše (deska, dílec,
// stěna) a mezi dvěma skříněmi.
import type { Id } from '../../ids/index.ts';
import {
  BETWEEN_FITS,
  BETWEEN_POSES,
  MOUNT_SIDES,
  type BetweenFit,
  type BetweenPose,
  type FaceHost,
  type MountSide,
  type WallSideFace,
} from '../../item/mount-types.ts';
import { HOST_PATH_SCHEMA, REBUILD_SCHEMA } from '../appliance/host.ts';
import { S, type JsonSchema } from '../schema.ts';

/** Vzdálenosti kraje kusu od hran plochy při pohledu na ni. */
export interface FaceEdges {
  readonly left?: number;
  readonly right?: number;
  readonly bottom?: number;
  readonly top?: number;
}

/** Hostitel v příkazu: líc stěny smí chybět (vybere se podle bodu). */
export type FaceHostParam =
  Exclude<FaceHost, { readonly wall: Id }> | { readonly wall: Id; readonly face?: WallSideFace };

export interface FaceParam {
  readonly kind: 'face';
  readonly side?: MountSide | 'side';
  readonly host?: FaceHostParam;
  /** Střed kusu v soustavě plochy (s `host`; místo bodu point – klik v editoru stolu, AI). */
  readonly u?: number;
  readonly v?: number;
  readonly angle?: number;
  readonly edges?: FaceEdges;
}

export interface BetweenParam {
  readonly kind: 'between';
  readonly cabinets?: readonly [Id, Id];
  readonly pose?: BetweenPose;
  readonly level?: number;
  readonly offset?: number;
  readonly fit?: BetweenFit;
}

const FREE_POSES = ['stand', 'lie', 'hang'] as const;
/** Volný panel: stojí, leží lícem nahoru, lícem dolů. */
export type FreePose = (typeof FREE_POSES)[number];

/** Uložení v parametrech příkazu. */
export type MountParam =
  | { readonly kind: 'free'; readonly pose?: FreePose }
  | {
      readonly kind: 'slot';
      readonly cabinetId: Id;
      readonly path?: readonly number[];
      readonly rebuild?: boolean;
    }
  | FaceParam
  | BetweenParam;

const pairOf = (items: JsonSchema): JsonSchema => ({ type: 'array', items, minItems: 2, maxItems: 2 });

const FACE_HOST_SCHEMA: JsonSchema = {
  description:
    'hostitel plochy: { worktop: id pracovní desky }, { board: [id skříně / stolu, id dílce] } (kterýkoli dílec, ' +
    'deska stolu je table:top), { behind: id skříně / stolu } (stěna za kusem – panel patří kusu a jde s ním), nebo ' +
    '{ wall: id stěny, face?: "ref" | "opp" } (stěna bez vazby na nábytek; bez face líc blíž bodu point); ' +
    'chybí = plocha pod kusem v point, u už uloženého kusu jeho dosavadní plocha',
  oneOf: [
    S.object({ worktop: S.id, cabinet: S.id }, ['worktop']),
    S.object({ board: pairOf({ type: 'string' }) }, ['board']),
    S.object({ behind: S.id }, ['behind']),
    S.object({ wall: S.id, face: S.enumOf(['ref', 'opp'], 'líc stěny') }, ['wall']),
  ],
};

const EDGES_SCHEMA: JsonSchema = {
  ...S.object(
    {
      left: S.number('od levé hrany plochy (mm)'),
      right: S.number('od pravé hrany (mm)'),
      bottom: S.number('od spodní hrany, u stěny od podlahy, u vodorovné plochy od přední hrany (mm)'),
      top: S.number('od horní hrany, u vodorovné plochy od zadní hrany (mm)'),
    },
    [],
  ),
  description:
    'místo u, v: vzdálenost kraje kusu od hran plochy při pohledu na ni (vodorovná plocha shora s čelem k sobě); ' +
    'vodorovně jedna z left / right, svisle jedna z bottom / top, nezadaný směr = na střed; záporná = přesah',
};

const FACE_SCHEMA = S.object(
  {
    kind: S.enumOf(['face'], 'na ploše'),
    side: S.enumOf([...MOUNT_SIDES, 'side'], 'strana dílce; side = vnější svislá'),
    host: FACE_HOST_SCHEMA,
    u: S.number('střed kusu v ploše po délce (mm), s host'),
    v: S.number('střed kusu v ploše po šířce nebo výšce (mm), s host'),
    angle: S.number('natočení kusu v ploše (°), výchozí 0'),
    edges: EDGES_SCHEMA,
  },
  ['kind'],
);

const BETWEEN_SCHEMA = S.object(
  {
    kind: S.enumOf(['between'], 'mezi dvěma skříněmi'),
    cabinets: pairOf(S.id),
    pose: S.enumOf(BETWEEN_POSES, 'seat = sedák (výchozí), back = opěrák'),
    level: S.number(
      'sedák: výška sedu, výchozí 450; opěrák: spodní hrana, výchozí výška sedu v mezeře, jinak 500 (mm nad podlahou)',
    ),
    offset: S.number('sedák od předních hran, opěrák od zadních (mm), výchozí 0'),
    fit: S.enumOf(
      BETWEEN_FITS,
      'width = šířka z mezery (výchozí), both = i hloubka / výška, none = vlastní míry',
    ),
  },
  ['kind'],
);

export const MOUNT_SCHEMA: JsonSchema = {
  description:
    'uložení kusu: { kind: "free", pose? } volně; { kind: "slot", cabinetId, path?, rebuild? } spotřebič v přihrádce skříně; ' +
    '{ kind: "face", side?, host?, u?, v?, angle?, edges? } na ploše – top = stojí na desce (dřez, ' +
    'mikrovlnka, průchodka), bottom = visí pod dílcem (vestavná digestoř pod horní skříňkou, zásuvka a žlab ' +
    'pod deskou stolu – u nich je bottom výchozí), left / right / front / back = strana svislého dílce v osách skříně ' +
    '(bok a příčka left / right, dvířka, záda front / back; chybí = vnější strana), kus zády k ní; u, v = střed ' +
    'kusu v soustavě plochy (mm od rohu dílce, u po délce, v po šířce, na svislé ploše výška nad spodní hranou, u ' +
    'stěny u po stěně a v nad podlahou), nebo edges = vzdálenosti od hran; bez polohy na svislé ploše a u panelu ' +
    'střed plochy; angle = natočení v ploše (na svislé proti směru hodin při pohledu na ni); poloha a výška se pak ' +
    'řídí plochou. Díl výřez za zády se vyřízne do dílce (zásuvka v boku). Čalouněný panel smí plochu ' +
    'přesahovat (dvoje dvířka, dvě skříně vedle sebe). { kind: "between", cabinets: [skříň, skříň], pose?, level?, ' +
    'offset?, fit? } panel mezi dvěma skříněmi (sedák, opěrák): drží na jejich bocích, šířka z mezery, dokud ji ' +
    'nepřepíšeš v params; v mezeře je jeden sedák a jeden opěrák, nový nahradí dosavadní',
  oneOf: [
    S.object(
      {
        kind: S.enumOf(['free'], 'volně'),
        pose: S.enumOf(
          FREE_POSES,
          'jen panel: stand = stojí, lie = leží lícem nahoru, hang = lícem dolů; chybí = zůstane, jak je',
        ),
      },
      ['kind'],
    ),
    S.object(
      {
        kind: S.enumOf(['slot'], 'v přihrádce'),
        cabinetId: S.id,
        path: HOST_PATH_SCHEMA,
        rebuild: REBUILD_SCHEMA,
      },
      ['kind', 'cabinetId'],
    ),
    FACE_SCHEMA,
    BETWEEN_SCHEMA,
  ],
};
