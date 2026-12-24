// Příkaz: nový trám (S4a). Osa ze dvou 3D bodů (z nad úrovní podlaží, základ 12), typ = průřez + materiál;
// bez typu se vezme výchozí průřez role (krokev 80/160, vaznice 160/200…).
import { autoJoinCuts } from '../../beam/auto-join.ts';
import { defaultBeamType, typeEndCuts } from '../../beam/type-defaults.ts';
import {
  BEAM_IFC,
  type Beam,
  type BeamHAlign,
  type BeamPoint,
  type BeamRole,
  type BeamEndCut,
  type BeamVAlign,
} from '../../beam/types.ts';
import { checkCut, notCutAway, END_CUT_SCHEMA } from './align.ts';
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
  startCut?: BeamEndCut;
  endCut?: BeamEndCut;
  /** Vaznice pod krokvemi: horní líc na spodním líci nosné vrstvy střechy (vztah). */
  underRoof?: string;
  /** Konce na líci / ose jiného trámu nebo desky se k němu připojí (zakončení „k prvku“, K3). */
  autoJoin?: boolean;
}

export const beamCreate = defineCommand<BeamCreateParams>({
  name: 'beam.create',
  label: 'Trám',
  description:
    'Vytvoří trám krovu (krokev, vaznici, sloupek…). start a end = body osy {x, y, z} v mm, z = výška nad ' +
    'úrovní podlaží storeyId. typeId = typ trámu (průřez + materiál, dotaz beamType.list); bez něj výchozí ' +
    'průřez role. Bez role platí výchozí prvek krovu typu (jinak obecný trám) a bez startCut / endCut výchozí ' +
    'zakončení typu. role určuje třídu IFC (sloupek = IfcColumn, obecný = IfcBeam, ostatní IfcMember). ' +
    'rotation = natočení průřezu kolem osy (°), vAlign / hAlign = kde leží osa v průřezu (výchozí střed). ' +
    'status = stávající / bourání / nový (zaměřený krov = existing). startCut / endCut = zakončení konců ' +
    '(square = kolmo, vertical = svisle, horizontal = vodorovně, angle + angle °, element + elementId trámu / desky). ' +
    'underRoof = id střechy: vaznice pod krokvemi (z se spočítá z roviny střechy a sleduje ji). ' +
    'autoJoin = konec, který leží na líci, ose nebo uvnitř jiného trámu či desky, se k němu připojí ' +
    '(zakončení element – posun / změna výšky prvku konec protáhne); jako při kreslení myší.',
  group: 'Krov',
  icon: 'beam',
  shortcut: 'J',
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
      startCut: END_CUT_SCHEMA,
      endCut: END_CUT_SCHEMA,
      underRoof: {
        type: 'string',
        description: 'id střechy: horní líc pod krokvemi (výška se spočítá a sleduje střechu)',
      },
      autoJoin: { type: 'boolean', description: 'připojit konce k prvkům, na kterých leží' },
    },
    ['storeyId', 'start', 'end'],
  ),
  run(model, p, ctx) {
    const storey = storeyOf(model, p.storeyId);
    const own = p.typeId ? beamTypeOf(model, p.typeId) : undefined;
    const role = p.role ?? own?.role ?? 'beam';
    const type = own ?? defaultBeamType(model, role);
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
    const auto = p.autoJoin ? autoJoinCuts(model, beam) : {};
    // Zakončení: zadané, pak připojení k prvku, na kterém konec leží, pak výchozí typu.
    const cuts = {
      ...typeEndCuts(model, beam, type),
      ...auto,
      ...(p.startCut && { startCut: checkCut(model, beam, p.startCut) }),
      ...(p.endCut && { endCut: checkCut(model, beam, p.endCut) }),
    };
    if (p.underRoof && model.elements[p.underRoof]?.category !== 'roof')
      fail('not-found', `Střecha ${p.underRoof} neexistuje`);
    const placed = p.underRoof ? { place: { kind: 'underRoof' as const, roofId: p.underRoof } } : {};
    if (p.startCut || p.endCut) notCutAway(model, { ...beam, ...cuts });
    // Výšku vaznice pod krokvemi dopočítá navázaný přepočet (beam/follow.ts) hned po příkazu.
    return { model: putElements(model, [{ ...beam, ...cuts, ...placed }]), created: [beam.id] };
  },
});
