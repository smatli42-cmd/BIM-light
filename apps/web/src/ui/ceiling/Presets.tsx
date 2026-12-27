// Předlohy v panelu Nový podhled (docs/navrh-podhledy, stav #novy): obrázky vestavěných a vlastních předloh.
import type { CeilingPresetKey } from '@bim-light/core';
import { choosePreset, deletePreset, ownPresets, presetChoice } from '../../session/ceiling-presets.ts';
import type { Session } from '../../session/session.ts';
import { Act, Grid, Section, Tile } from '../cabinet-menu/parts.tsx';
import { FlatPic, LedBandPic, LedIslandPic, LevelPic } from './pics.tsx';

type Key = CeilingPresetKey | 'ledIsland';

const BUILT_IN: readonly (readonly [Key, string, string])[] = [
  ['flat', 'Rovný', 'jedna výška'],
  ['ledIsland', 'Ostrůvek s LED', 'i se světlem'],
  ['band', 'Pás s LED', 'po obvodu'],
  ['raise', 'Zvýšený střed', 'LED kaslík'],
  ['drop', 'Nad linkou', 'sníženina'],
  ['island', 'Ostrůvek', 'nad stolem'],
];

/** Obrázek předlohy: vlastní podle své první úrovně. */
export function PresetPic({ s }: { s: Session }) {
  const c = presetChoice(s);
  if ('key' in c) return pic(c.key);
  const level = ownPresets().find((p) => p.name === c.own)?.levels[0];
  return level ? <LevelPic kind={level.kind} /> : <FlatPic />;
}

const pic = (key: Key) =>
  key === 'flat' ? (
    <FlatPic />
  ) : key === 'ledIsland' ? (
    <LedIslandPic />
  ) : key === 'band' ? (
    <LedBandPic />
  ) : (
    <LevelPic kind={key} />
  );

export function Presets({ s }: { s: Session }) {
  const now = presetChoice(s);
  return (
    <Section title="Jak má vypadat">
      <Grid>
        {BUILT_IN.map(([key, name, note]) => (
          <Tile
            key={key}
            testid={`ceiling-preset-${key}`}
            name={name}
            note={note}
            pic={pic(key)}
            on={'key' in now && now.key === key}
            run={() => choosePreset(s, { key })}
          />
        ))}
        {ownPresets().map((p) => (
          <Tile
            key={p.name}
            testid={`ceiling-preset-own-${p.name}`}
            name={p.name}
            note="vlastní"
            pic={p.levels[0] ? <LevelPic kind={p.levels[0].kind} /> : <FlatPic />}
            on={'own' in now && now.own === p.name}
            run={() => choosePreset(s, { own: p.name })}
          />
        ))}
      </Grid>
      {'own' in now && (
        <div class="cm-tlac">
          <Act testid="ceiling-preset-delete" run={() => deletePreset(s, now.own)}>
            Smazat předlohu
          </Act>
        </div>
      )}
    </Section>
  );
}
