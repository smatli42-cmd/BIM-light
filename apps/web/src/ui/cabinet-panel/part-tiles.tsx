// Dlaždice „Podnož stolu“ a „Tvar konzole“ (STAV-tvary-3d D 2, 5): vestavěné druhy a za nimi vlastní díly z 3D
// šablon projektu a vzory knihovny. Klik = jeden příkaz (cabinet.setTable, cabinet.updateFitting).
import {
  partTemplateId,
  type Cabinet,
  type CabinetFitting,
  type Model,
  type PartMount,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Pic, R } from './draw.tsx';
import { Tiles } from './fields.tsx';
import { PART_TILE, partTiles } from './part-pic.tsx';

const BracketPic = () => (
  <Pic w={76} h={50}>
    <R x={17} y={6} w={42} h={4} c="d-bok" />
    <R x={20} y={10} w={3} h={30} c="d-hlf" />
    <R x={23} y={10} w={32} h={3} c="d-hlf" />
  </Pic>
);

/** Hodnota dlaždice vlastního dílu podle typu; null = vestavěný tvar. */
export const ownValue = (m: Model, typeId: string | undefined, mount: PartMount) => {
  const id = partTemplateId(m, typeId, mount);
  return id && `${PART_TILE}${id}`;
};

const PLAIN = 'plain';

export function BracketTiles({ s, c, f }: { s: Session; c: Cabinet; f: CabinetFitting }) {
  const pick = (v: string) =>
    s.run('cabinet.updateFitting', {
      ...{ cabinetId: c.id, fittingId: f.id },
      part: v === PLAIN ? null : { template: v.slice(PART_TILE.length) },
    });
  return (
    <Tiles
      testid={`fitting-${f.id}-shape`}
      label="Tvar konzole"
      value={ownValue(s.model, f.typeId, 'shelfSupport') ?? PLAIN}
      items={[{ v: PLAIN, name: 'Konzole L', pic: <BracketPic /> }, ...partTiles(s.model, 'shelfSupport')]}
      on={pick}
    />
  );
}
