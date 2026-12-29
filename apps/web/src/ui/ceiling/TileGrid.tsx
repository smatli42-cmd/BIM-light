// Rastr kazet v panelu (docs/navrh-podhledy, stav kazety): počátek od středu, nebo od rohu, jako dva obrázky a pod nimi
// počty celých a řezaných kazet. Mění ho ceiling.updateLevel.
import type { CeilingGridStart, LevelSummary } from '@bim-light/core';
import { flag } from '../../flags.ts';
import type { Session } from '../../session/session.ts';
import { Grid, Note, Section, Tile } from '../cabinet-menu/parts.tsx';
import { mm } from './fields.tsx';
import { GridStartPic } from './pics.tsx';

const STARTS: readonly (readonly [CeilingGridStart, string, string])[] = [
  ['center', 'Od středu', 'kraje stejné'],
  ['corner', 'Od rohu', 'vlevo nahoře celá'],
];

export const tilesOn = (): boolean => flag('podhledy-kazety');

/** Krajní díly jednoho směru: stejné jednou, různé obě. */
const pair = ([a, b]: readonly [number, number]) => (Math.abs(a - b) < 1 ? mm(a) : `${mm(a)} a ${mm(b)}`);

export function TileGrid({ s, ceilingId, l }: { s: Session; ceilingId: string; l: LevelSummary }) {
  const t = l.tiles;
  if (!t || !tilesOn()) return null;
  return (
    <Section title="Rastr kazet">
      <Grid>
        {STARTS.map(([start, name, note]) => (
          <Tile
            key={start}
            testid={`ceiling-grid-${start}`}
            name={name}
            note={note}
            pic={<GridStartPic start={start} />}
            on={t.start === start}
            run={() =>
              t.start !== start &&
              void s.run('ceiling.updateLevel', { ceilingId, levelId: l.id, gridStart: start })
            }
          />
        ))}
      </Grid>
      <div data-testid="ceiling-grid-counts">
        <Note>
          {`${t.columns} × ${t.rows} kazet, celých ${t.whole}, řezaných ${t.cut}. Kraje: sloupce ${pair(t.sides)} mm, řady ${pair(t.ends)} mm.`}
        </Note>
      </div>
    </Section>
  );
}
