// Dlaždice vzorů čalounění (STAV-calouneni 2): vlastní vzory projektu a vzory knihovny, obrázek ze skutečného tvaru.
// Čalounění dílce i společný sedák sestavy vybírají ze stejné nabídky.
import type { Model } from '@bim-light/core';
import { Pic, R } from './draw.tsx';
import { Tiles } from './fields.tsx';
import { PART_TILE, partTiles } from './part-pic.tsx';
import { ownValue } from './part-tiles.tsx';

const PLAIN = 'plain';

/** Hladká pěna bez vzoru (společný sedák jako dosud). */
const FoamPic = () => (
  <Pic w={76} h={50}>
    <R x={8} y={16} w={60} h={18} c="d-soft" />
    <R x={8} y={34} w={60} h={4} c="d-bok" />
  </Pic>
);

export function PatternTiles(p: {
  m: Model;
  typeId: string | undefined;
  testid: string;
  /** Název první dlaždice „bez vzoru“; chybí = vzor být musí. */
  plain?: string;
  /** Vybraný vzor: id šablony projektu, nebo klíč knihovny; '' = bez vzoru. */
  on: (template: string) => void;
}) {
  return (
    <Tiles
      testid={p.testid}
      label="Vzor čalounění"
      cols={2}
      value={ownValue(p.m, p.typeId, 'upholstery') || (p.plain ? PLAIN : null)}
      items={[
        ...(p.plain ? [{ v: PLAIN, name: p.plain, pic: <FoamPic /> }] : []),
        ...partTiles(p.m, 'upholstery'),
      ]}
      on={(v) => p.on(v === PLAIN ? '' : v.slice(PART_TILE.length))}
    />
  );
}
