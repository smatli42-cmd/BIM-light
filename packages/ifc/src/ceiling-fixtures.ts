// Zařízení v podhledu v IFC (návrh podhledů P8): svítidlo, výustka, hlásič a revizní dvířka jako prvky své třídy v místnosti,
// spojené s podhledem (IfcRelConnectsElements). Tělesa a barvy jsou tytéž jako ve 3D, otvor má deska podhledu.
import {
  FIXTURE_COLORS,
  fixtureLabel,
  fixtureParts,
  fixturePlace,
  fixtures,
  fixtureRoomAt,
  type ElectroType,
  type Fixture,
  type FixturePart,
  type Id,
  type Model,
  type PlanePolygon,
} from '@bim-light/core';
import type { Storeys } from './ceiling.ts';
import { prismSolids, shapeOf } from './ceiling-body.ts';
import type { Rooms } from './ceiling-parts.ts';
import { placement, type IfcContext } from './context.ts';
import { derivedGlobalId, modelGlobalId } from './guid.ts';
import { statusProp, textProp, writeProps } from './props.ts';
import { bool, en, str, type Raw } from './step.ts';
import { SurfaceStyles } from './surface-style.ts';

/** Třídy zařízení a jejich PredefinedType v IFC4; třída mimo seznam se zapíše jako obecný prvek. */
const KNOWN: Readonly<Record<string, readonly [pset: string | null, types: string]>> = {
  IfcLightFixture: ['Pset_LightFixtureTypeCommon', 'POINTSOURCE DIRECTIONSOURCE SECURITYLIGHTING'],
  IfcAirTerminal: ['Pset_AirTerminalTypeCommon', 'DIFFUSER GRILLE LOUVRE REGISTER'],
  IfcDoor: ['Pset_DoorCommon', 'DOOR GATE TRAPDOOR'],
  IfcSensor: ['Pset_SensorTypeCommon', 'COSENSOR SMOKESENSOR MOVEMENTSENSOR HEATSENSOR FIRESENSOR GASSENSOR'],
  IfcCommunicationsAppliance: ['Pset_CommunicationsApplianceTypeCommon', 'NETWORKAPPLIANCE ROUTER ANTENNA'],
  IfcAudioVisualAppliance: ['Pset_AudioVisualApplianceTypeCommon', 'CAMERA DISPLAY PROJECTOR SPEAKER'],
  IfcBuildingElementProxy: [null, ''],
};

const LOOKS: Readonly<Record<FixturePart['role'], string>> = {
  ...{ body: 'Zařízení', light: 'Svítící plocha', housing: 'Zapuštěná část', cord: 'Závěs' },
};

const classOf = (t: ElectroType) => (KNOWN[t.ifcClass] ? t.ifcClass : 'IfcBuildingElementProxy');
const kindOf = (t: ElectroType) =>
  KNOWN[classOf(t)]?.[1].split(' ').includes(t.predefinedType) ? t.predefinedType : 'USERDEFINED';

/** Půdorys části v osách zařízení. */
function local({ at, ex }: Fixture, part: FixturePart): PlanePolygon {
  const outer = part.outline.map((p) => {
    const [x, y] = [p.x - at.x, p.y - at.y];
    return { x: x * ex.x + y * ex.y, y: y * ex.x - x * ex.y };
  });
  return { outer, holes: [] };
}

function writeType(c: IfcContext, t: ElectroType): Raw {
  const cls = classOf(t);
  return c.w.add(`${cls}Type`, [
    ...[str(modelGlobalId(t.id)), null, str(t.name), str(t.description), null, null, null, null],
    ...[str(t.name), en(kindOf(t))],
    ...(cls === 'IfcDoor' ? [en('NOTDEFINED'), bool(false), null] : []),
  ]);
}

function writeFixture(
  c: IfcContext,
  m: Model,
  x: Fixture,
  parent: Raw,
  elevation: number,
  styles: SurfaceStyles,
) {
  const { el, type: t, body } = x;
  const { level } = fixturePlace(m, x);
  const cls = classOf(t);
  const solids = fixtureParts(x, { level }).flatMap((part) => {
    const made = prismSolids(c, level, [{ polygons: [local(x, part)], z0: part.z0, z1: part.z1 }]);
    const look = { name: LOOKS[part.role], color: FIXTURE_COLORS[part.role], opacity: 1 };
    for (const solid of made) styles.apply(solid, look);
    return made;
  });
  const entity = c.w.add(cls, [
    ...[str(modelGlobalId(el.id)), null, str(fixtureLabel(x)), null, str(t.name)],
    placement(c, parent, { ...x.at, z: level - elevation }, x.ex),
    ...[shapeOf(c, solids), str(el.mark)],
    ...(cls === 'IfcDoor' ? [body.depth, body.width] : []),
    en(kindOf(t)),
    ...(cls === 'IfcDoor' ? [en('NOTDEFINED'), null] : []),
  ]);
  const pset = KNOWN[cls]?.[0];
  if (pset)
    writeProps(c, `${el.id}/pset`, entity, pset, [
      ...textProp(c, 'Reference', t.name, 'IFCIDENTIFIER'),
      statusProp(c, el.status),
    ]);
  return entity;
}

/** Zapíše zařízení hlavního modelu, která se drží podhledu nebo stropu místnosti. */
export function writeCeilingFixtures(
  c: IfcContext,
  m: Model,
  storeys: Storeys,
  rooms: Rooms,
  ceilings: ReadonlyMap<Id, Raw>,
) {
  const styles = new SurfaceStyles(c);
  const types = new Map<Id, Raw>();
  const byStorey = new Map<Id, Raw[]>();
  const bySpace = new Map<Id, Raw[]>();
  const byType = new Map<string, { type: Raw; els: Raw[] }>();
  const byId = new Map<Id, Raw>();
  for (const x of fixtures(m)) {
    const { el, type: t } = x;
    if (el.variant.kind !== 'main') continue;
    c.report.attempt('electro', el.id, () => {
      const storey = storeys.get(el.storeyId);
      if (!storey) return `podlaží ${el.storeyId} neexistuje`;
      const inRoom = fixtureRoomAt(m, el, x.at)?.id ?? '';
      const room = rooms.get(inRoom);
      const entity = writeFixture(c, m, x, (room ?? storey).placement, storey.elevation, styles);
      const [map, id] = room ? [bySpace, inRoom] : [byStorey, el.storeyId];
      map.set(id, [...(map.get(id) ?? []), entity]);
      byId.set(el.id, entity);
      const type = types.get(t.id) ?? writeType(c, t);
      types.set(t.id, type);
      byType.set(t.id, { type, els: [...(byType.get(t.id)?.els ?? []), entity] });
      const ceiling = ceilings.get(fixturePlace(m, x).ceilingId ?? '');
      if (ceiling) {
        const gid = str(derivedGlobalId(`${el.id}/in-ceiling`));
        c.w.add('IfcRelConnectsElements', [gid, null, null, null, null, ceiling, entity]);
      }
      return undefined;
    });
  }
  return { byStorey, bySpace, byType, byId };
}
