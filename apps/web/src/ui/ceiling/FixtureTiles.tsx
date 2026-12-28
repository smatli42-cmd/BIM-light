// Karta Přidat, sekce Do podhledu (docs/navrh-podhledy, ZARIZ): bodovky, svítidla, výustka, dvířka a hlásič obrázkem.
// Dlaždice nabije kurzor (fixture-add.ts). Svítidla vložená dřív v elektru jde převzít jedním tlačítkem.
import { adoptable, solvedCeiling, type Ceiling, type FixtureKind } from '@bim-light/core';
import {
  addingFixture,
  pickFixtureTile,
  type FixtureTile,
} from '../../interaction/tools/select/fixture-add.ts';
import { fixturesOn } from '../../session/ceiling-fixture.ts';
import type { Session } from '../../session/session.ts';
import { Act, Grid, Section, Tile } from '../cabinet-menu/parts.tsx';

const TILES: readonly (readonly [FixtureTile, string, string?])[] = [
  ['spot', 'Bodovka'],
  ['row', 'Řada bodovek', 'rozdělí sama'],
  ['linear', 'Liniové svítidlo'],
  ['pendant', 'Závěsné svítidlo'],
  ['vent', 'Výustka', 'štěrbinová'],
  ['access', 'Revizní dvířka', '400 × 400'],
  ['smoke', 'Hlásič kouře'],
];

const Spot = ({ x = 0 }: { x?: number }) => (
  <>
    <circle cx={x} r="75" />
    <path d={`M${x - 53} -53L${x + 53} 53M${x - 53} 53L${x + 53} -53`} />
  </>
);

function Sign({ kind }: { kind: FixtureTile }) {
  switch (kind) {
    case 'spot':
      return <Spot />;
    case 'row':
      return (
        <>
          {[-300, -100, 100, 300].map((x) => (
            <Spot key={x} x={x} />
          ))}
        </>
      );
    case 'linear':
      return <rect x="-750" y="-30" width="1500" height="60" />;
    case 'pendant':
      return (
        <>
          <circle r="150" />
          <circle r="28" class="pln" />
        </>
      );
    case 'vent':
      return (
        <>
          <rect x="-600" y="-50" width="1200" height="100" />
          <path d="M-600 -17H600M-600 17H600" />
        </>
      );
    case 'access':
      return (
        <>
          <rect x="-200" y="-200" width="400" height="400" />
          <path d="M-200 -200L200 200M-200 200L200 -200" />
        </>
      );
    case 'smoke':
      return (
        <>
          <circle r="100" />
          <text text-anchor="middle" y="38" font-size="105">
            H
          </text>
        </>
      );
  }
}

/** Značka zařízení z makety; jiné svítidlo převzaté z elektra (null) má značku bodovky. */
export const FixturePic = ({ kind }: { kind: FixtureKind | 'row' | null }) => (
  <svg
    class="cm-pic cl-pic cl-zn"
    viewBox={kind === 'vent' || kind === 'linear' ? '-800 -480 1600 960' : '-420 -260 840 520'}
    aria-hidden="true"
  >
    <Sign kind={kind ?? 'spot'} />
  </svg>
);

export function AddFixture({ s, c }: { s: Session; c: Ceiling }) {
  if (!fixturesOn()) return null;
  const solved = solvedCeiling(s.model, c.id);
  const old = solved ? adoptable(s.model, solved).length : 0;
  const armed = addingFixture(s);
  return (
    <Section title="Do podhledu">
      <Grid>
        {TILES.map(([tile, name, note]) => (
          <Tile
            key={tile}
            testid={`ceiling-add-${tile}`}
            name={name}
            note={note}
            pic={<FixturePic kind={tile} />}
            on={armed === tile}
            run={() => pickFixtureTile(s, tile)}
          />
        ))}
      </Grid>
      {old > 0 && (
        <div class="cm-tlac">
          <Act testid="ceiling-adopt" run={() => void s.run('ceiling.adoptFixtures', { ceilingId: c.id })}>
            {`Převzít svítidla z elektra (${old})`}
          </Act>
        </div>
      )}
    </Section>
  );
}
