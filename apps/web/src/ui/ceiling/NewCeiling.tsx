// Nástroj Podhled: panel Nový podhled podle makety (docs/navrh-podhledy, stav #novy). Obrázky předloh
// dává Presets.tsx.
import {
  setCeilingDefaults,
  ceilingDefaults,
  newCeilingType,
  newHeights,
  type CeilingShape,
} from '../../session/ceiling-state.ts';
import { heightLimits, type CeilingHeight } from '@bim-light/core';
import { stropOn } from '../../session/ceiling-flags.ts';
import type { Session } from '../../session/session.ts';
import { Grid, Section, Tile } from '../cabinet-menu/parts.tsx';
import { Icon } from '../icons/Icon.tsx';
import type { IconName } from '../icons/paths.ts';
import { HeightFields, mm, TypeTiles } from './fields.tsx';
import { FlatPic } from './pics.tsx';
import { islandChosen } from '../../session/ceiling-presets.ts';
import { newIsland, setNewIsland } from '../../session/ceiling-island.ts';
import { IslandForm } from './IslandForm.tsx';
import { PresetPic, Presets } from './Presets.tsx';

const PLACES = [
  ['room', 'Celá místnost'],
  ['own', 'Vlastní obrys'],
] as const;

const SHAPES: readonly (readonly [CeilingShape, IconName, string])[] = [
  ['rect', 'slab-rect', 'Obdélník'],
  ['rotated', 'slab-rotated', 'Natočený obdélník'],
  ['polygon', 'slab-polygon', 'Body, úsečky a oblouky'],
  ['circle', 'circle-center', 'Kruh'],
];

/** Kam: celá místnost, nebo vlastní obrys a jeho tvar. */
function Where({ s }: { s: Session }) {
  const d = ceilingDefaults(s);
  return (
    <Section title="Kam">
      <div class="cm-seg kam" role="group" aria-label="Kam">
        {PLACES.map(([place, name]) => (
          <button
            key={place}
            type="button"
            class="cp-b"
            data-testid={`ceiling-place-${place}`}
            aria-pressed={d.place === place}
            onClick={() => setCeilingDefaults(s, { place })}
          >
            {name}
          </button>
        ))}
      </div>
      {d.place === 'own' && (
        <div class="cl-tvar" role="group" aria-label="Tvar obrysu">
          {SHAPES.map(([shape, icon, name]) => (
            <button
              key={shape}
              type="button"
              class="cp-b"
              data-testid={`ceiling-shape-${shape}`}
              aria-label={name}
              title={name}
              aria-pressed={d.shape === shape}
              onClick={() => setCeilingDefaults(s, { shape })}
            >
              <Icon name={icon} size={18} />
            </button>
          ))}
        </div>
      )}
    </Section>
  );
}

/** Výška mimo meze se nezapíše (stejné meze má ceiling.create). */
function setHeight(s: Session, height: CeilingHeight, structure: number) {
  const { min, max } = heightLimits(structure)[height.from === 'slab' ? 'drop' : 'clear'];
  if (height.value < min || height.value > max)
    return s.toast(`Hodnota jde od ${mm(min)} do ${mm(max)} mm.`, 'bad');
  setCeilingDefaults(s, { height });
}

/** Bez pohledu na strop je tu jen rovný podhled. */
const OnlyFlat = () => (
  <Section title="Jak má vypadat">
    <Grid>
      <Tile
        testid="ceiling-preset-flat"
        name="Rovný"
        note="jedna výška"
        pic={<FlatPic />}
        on
        run={() => {}}
      />
    </Grid>
  </Section>
);

/** Výška, obrys a skladba; hotový ostrůvek má místo nich svých šest mír. */
function Settings({ s }: { s: Session }) {
  const { structure, clear, drop } = newHeights(s);
  return (
    <>
      <HeightFields clear={clear} drop={drop} of="new" on={(h) => setHeight(s, h, structure)} />
      <Where s={s} />
      <TypeTiles
        s={s}
        title="Skladba"
        value={newCeilingType(s)?.ref ?? null}
        on={(t) => setCeilingDefaults(s, { typeRef: t.ref })}
      />
    </>
  );
}

export function NewCeiling({ s }: { s: Session }) {
  const island = islandChosen(s);
  return (
    <>
      <header class="cm-hd">
        {stropOn() ? <PresetPic s={s} /> : <FlatPic />}
        <div>
          <h2 data-testid="infobox-title">Nový podhled</h2>
          <p>Vyberte předlohu a klikněte do místnosti</p>
        </div>
      </header>
      <div class="cm-in">
        {stropOn() ? <Presets s={s} /> : <OnlyFlat />}
        {island ? (
          <IslandForm z={newIsland(s)} of="new" on={(p) => void setNewIsland(s, p)} />
        ) : (
          <Settings s={s} />
        )}
      </div>
    </>
  );
}
