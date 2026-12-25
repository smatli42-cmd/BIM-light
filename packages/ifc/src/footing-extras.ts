// Izolace základu a zemnicí pásek v IFC (návrh základů kap. 4): izolace = IfcCovering po vrstvách připojený k základu
// (IfcRelCoversBldgElements), pásek = IfcCableSegment jako vodič, s tělesem v ose pasu a délkou z výkazu.
import {
  coverParts,
  earthStripBodies,
  earthStripOf,
  earthText,
  footingMark,
  loftVolume,
  type FootingSolved,
  type Id,
  type Loft,
  type Model,
} from '@bim-light/core';
import { placement, type IfcContext } from './context.ts';
import { derivedGlobalId } from './guid.ts';
import { loftItems, loftRep } from './loft-shape.ts';
import { material } from './materials.ts';
import { quantity, statusProp, textProp, writeProps, writeQuantities } from './props.ts';
import { en, str, type Raw } from './step.ts';

interface Storey {
  readonly placement: Raw;
  readonly elevation: number;
}

/** Umístění v podlaží a tvar; výšky těles jsou od ±0,000. */
function body(c: IfcContext, storey: Storey, list: readonly Loft[]): readonly [Raw, Raw] {
  const z = Math.min(...list.map((l) => l.z0));
  const place = placement(c, storey.placement, { x: 0, y: 0, z: z - storey.elevation });
  const rep = loftRep(c, loftItems(c, list, z));
  return [place, c.w.add('IfcProductDefinitionShape', [null, null, [rep]])];
}

const gid = (key: string) => str(derivedGlobalId(key));

function insulation(
  c: IfcContext,
  m: Model,
  s: FootingSolved,
  footing: Raw,
  storey: Storey,
  mats: Map<Id, Raw>,
): Raw[] {
  const made = coverParts(s.type).flatMap((part, i): Raw[] => {
    const list = s.cover.filter((b) => b.part === part);
    const thickness = s.type.cover?.[i]?.thickness ?? 0;
    if (!list.length || !thickness) return [];
    const key = `${s.footing.id}/cover/${part.id}`;
    const [place, shape] = body(c, storey, list);
    const name = str(m.materials[part.materialId]?.name ?? part.name);
    const e = c.w.add('IfcCovering', [
      ...[gid(key), null, name, null, str(part.name), place, shape],
      ...[str(footingMark(m, s.footing)), en('INSULATION')],
    ]);
    const own = material(c, m, mats, part.materialId);
    c.w.add('IfcRelAssociatesMaterial', [gid(`${key}/material`), null, null, null, [e], own]);
    writeProps(c, `${key}/pset`, e, 'Pset_CoveringCommon', [statusProp(c, s.footing.status)]);
    writeQuantities(c, `${key}/qto`, e, 'Qto_CoveringBaseQuantities', [
      quantity(c, 'Length', 'Width', thickness),
      quantity(c, 'Area', 'NetArea', list.reduce((t, b) => t + loftVolume(b), 0) / thickness / 1e6),
    ]);
    return [e];
  });
  if (made.length)
    c.w.add('IfcRelCoversBldgElements', [
      ...[gid(`${s.footing.id}/covers`), null, null, null, footing, made],
    ]);
  return made;
}

function earth(c: IfcContext, m: Model, s: FootingSolved, storey: Storey): Raw[] {
  const strip = earthStripOf(m, s);
  const list = earthStripBodies(m, s);
  if (!strip || !list.length) return [];
  const key = `${s.footing.id}/earth`;
  const [place, shape] = body(c, storey, list);
  const text = str(earthText(strip.strip));
  const e = c.w.add('IfcCableSegment', [
    ...[gid(key), null, str('Zemnicí pásek'), null, text, place, shape],
    ...[str(footingMark(m, s.footing)), en('CONDUCTORSEGMENT')],
  ]);
  const { outlets } = strip;
  writeProps(c, `${key}/pset`, e, 'BIMlight_EarthStrip', [
    statusProp(c, s.footing.status),
    ...textProp(c, 'Size', earthText(strip.strip)),
    ...textProp(c, 'Outlets', outlets.length ? String(outlets.length) : undefined),
  ]);
  writeQuantities(c, `${key}/qto`, e, 'Qto_CableSegmentBaseQuantities', [
    quantity(c, 'Length', 'Length', strip.length * 1000),
  ]);
  return [e];
}

/** Zapíše izolaci a zemnicí pásek základu; vrací prvky do podlaží. */
export const writeFootingExtras = (
  c: IfcContext,
  m: Model,
  s: FootingSolved,
  footing: Raw,
  storey: Storey,
  mats: Map<Id, Raw>,
): Raw[] => [...insulation(c, m, s, footing, storey, mats), ...earth(c, m, s, storey)];
