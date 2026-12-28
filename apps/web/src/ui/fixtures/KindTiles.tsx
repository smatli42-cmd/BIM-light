// Dlaždice „Druh“ (Závěsné / Stojící): při vkládání i u vybraného předmětu.
import type { Model } from '@bim-light/core';
import type { FixtureKind } from '../../session/fixtures.ts';
import { Grid, Section, Tile } from '../cabinet-menu/parts.tsx';
import { SymbolPic } from './SymbolPic.tsx';

export function KindTiles(p: {
  m: Model;
  kinds: readonly FixtureKind[];
  value: string;
  on: (template: string) => void;
}) {
  if (p.kinds.length < 2) return null;
  return (
    <Section title="Druh">
      <Grid>
        {p.kinds.map((k) => (
          <Tile
            key={k.template}
            testid={`fixture-kind-${k.template}`}
            name={k.name}
            pic={<SymbolPic m={p.m} template={k.template} />}
            on={k.template === p.value}
            run={() => k.template !== p.value && p.on(k.template)}
          />
        ))}
      </Grid>
    </Section>
  );
}
