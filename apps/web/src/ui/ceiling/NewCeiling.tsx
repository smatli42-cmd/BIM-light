// Nástroj Podhled: panel Nový podhled podle makety (docs/navrh-podhledy, stav #novy). Obrázky předloh
// dává Presets.tsx.
import {
  setCeilingDefaults,
  ceilingDefaults,
  newCeilingType,
  highestOverRooms,
  newHeights,
  type CeilingShape,
} from '../../session/ceiling-state.ts';
import { heightLimits, type CeilingHeight } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Note, Section } from '../cabinet-menu/parts.tsx';
import { Icon } from '../icons/Icon.tsx';
import type { IconName } from '../icons/paths.ts';
import { AtticTiles } from './Attic.tsx';
import { atticHere, newAttic, setNewAttic } from '../../session/ceiling-attic.ts';
import { HeightFields, mm, TypeTiles } from './fields.tsx';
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
  const { min, max } = heightLimits(structure, highestOverRooms(s))[
    height.from === 'slab' ? 'drop' : 'clear'
  ];
  if (height.value < min || height.value > max)
    return s.toast(`Hodnota jde od ${mm(min)} do ${mm(max)} mm.`, 'bad');
  setCeilingDefaults(s, { height });
}

/** Výška, obrys a skladba; hotový ostrůvek má místo nich svých šest mír. */
function Settings({ s }: { s: Session }) {
  const { structure, clear, drop } = newHeights(s);
  const inAttic = ceilingDefaults(s).place === 'room' && atticHere(s);
  const path = inAttic ? newAttic(s) : null;
  return (
    <>
      {inAttic && <AtticTiles value={path} on={(p) => setNewAttic(s, p)} />}
      {path ? (
        <Note>Klikněte do místnosti. Výšku vodorovné části, předstěnu a zlomy nastavíte hned potom.</Note>
      ) : (
        <HeightFields clear={clear} drop={drop} of="new" on={(h) => setHeight(s, h, structure)} />
      )}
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
        <PresetPic s={s} />
        <div>
          <h2 data-testid="infobox-title">Nový podhled</h2>
          <p>Vyberte předlohu a klikněte do místnosti</p>
        </div>
      </header>
      <div class="cm-in">
        <Presets s={s} />
        {island ? (
          <IslandForm z={newIsland(s)} of="new" on={(p) => void setNewIsland(s, p)} />
        ) : (
          <Settings s={s} />
        )}
      </div>
    </>
  );
}
