// Příkaz: nový trám (S4a). Osa ze dvou 3D bodů (z nad úrovní podlaží, základ 12), typ = průřez + materiál;
// bez typu se vezme výchozí průřez role (krokev 80/160, vaznice 160/200…).
import { DEFAULT_BEAM_TYPE } from '../../beam/library.ts';
import {
  BEAM_IFC,
  type Beam,
  type BeamHAlign,
  type BeamPoint,
  type BeamRole,
  type BeamVAlign,
} from '../../beam/types.ts';
import { STATUSES, type Status } from '../../model/types.ts';
import { putElements } from '../../model/update.ts';
import { storeyOf } from '../lookup.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import {
  beamTypeOf,
  checkAxis,
  H_ALIGN_SCHEMA,
  POINT3_SCHEMA,
  ROLE_SCHEMA,
  ROTATION_SCHEMA,
  V_ALIGN_SCHEMA,
} from './shared.ts';

export interface BeamCreateParams {
  storeyId: string;
  typeId?: string;
  role?: BeamRole;
  start: BeamPoint;
  end: BeamPoint;
  rotation?: number;
  vAlign?: BeamVAlign;
  hAlign?: BeamHAlign;
  status?: Status;
}

export const beamCreate = defineCommand<BeamCreateParams>({
  name: 'beam.create',
  label: 'Trám',
  description:
    'Vytvoří trám krovu (krokev, vaznici, sloupek…). start a end = body osy {x, y, z} v mm, z = výška nad ' +
    'úrovní podlaží storeyId. typeId = typ trámu (průřez + materiál, dotaz beamType.list); bez něj výchozí ' +
    'průřez role. role určuje třídu IFC (sloupek = IfcColumn, obecný = IfcBeam, ostatní IfcMember). ' +
    'rotation = natočení průřezu kolem osy (°), vAlign / hAlign = kde leží osa v průřezu (výchozí střed). ' +
    'status = stávající / bourání / nový (zaměřený krov = existing).',
  group: 'Krov',
  icon: 'beam',
  shortcut: 'B',
  params: S.object(
    {
      storeyId: S.id,
      typeId: S.id,
      role: ROLE_SCHEMA,
      start: POINT3_SCHEMA,
      end: POINT3_SCHEMA,
      rotation: ROTATION_SCHEMA,
      vAlign: V_ALIGN_SCHEMA,
      hAlign: H_ALIGN_SCHEMA,
      status: S.enumOf(STATUSES, 'stav: stávající / bourání / nový'),
    },
    ['storeyId', 'start', 'end'],
  ),
  run(model, p, ctx) {
    const storey = storeyOf(model, p.storeyId);
    const role = p.role ?? 'beam';
    const type = p.typeId ? beamTypeOf(model, p.typeId) : model.beamTypes[DEFAULT_BEAM_TYPE[role]];
    if (!type) fail('not-found', 'V projektu chybí výchozí typ trámu; zadej typeId');
    checkAxis(p.start, p.end);
    const beam: Beam = {
      id: ctx.newId(),
      ifcClass: BEAM_IFC[role].ifcClass,
      category: 'beam',
      discipline: 'structure',
      status: p.status ?? 'new',
      variant: ctx.variant,
      storeyId: storey.id,
      typeId: type.id,
      role,
      start: { x: p.start.x, y: p.start.y, z: p.start.z },
      end: { x: p.end.x, y: p.end.y, z: p.end.z },
      rotation: p.rotation ?? 0,
      vAlign: p.vAlign ?? 'center',
      hAlign: p.hAlign ?? 'center',
    };
    return { model: putElements(model, [beam]), created: [beam.id] };
  },
});
