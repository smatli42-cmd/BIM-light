// Předlohy v panelu Nový podhled (docs/navrh-podhledy, stav #novy): obrázky vestavěných a vlastních předloh.
import type { CeilingPresetKey, PresetRow } from '@bim-light/core';
import {
  addBrowserPresets,
  browserOnlyPresets,
  choosePreset,
  chosenOwn,
  deletePreset,
  ownPresetRows,
  presetChoice,
} from '../../session/ceiling-presets.ts';
import { wordsOn } from '../../session/ceiling-words.ts';
import type { Session } from '../../session/session.ts';
import { Act, Grid, Section, Tile } from '../cabinet-menu/parts.tsx';
import { FlatPic, LedBandPic, LedIslandPic, LevelPic, WordsPic } from './pics.tsx';

type Key = CeilingPresetKey | 'ledIsland' | 'words';

const BUILT_IN: readonly (readonly [Key, string, string])[] = [
  ['flat', 'Rovný', 'jedna výška'],
  ['ledIsland', 'Ostrůvek s LED', 'i se světlem'],
  ['band', 'Pás s LED', 'po obvodu'],
  ['raise', 'Zvýšený střed', 'LED kaslík'],
  ['drop', 'Nad linkou', 'sníženina'],
  ['island', 'Ostrůvek', 'nad stolem'],
  ['words', 'Popsat slovy', 'navrhne AI'],
];

/** Obrázek předlohy: vlastní podle své první úrovně. */
export function PresetPic({ s }: { s: Session }) {
  const c = presetChoice(s);
  if ('key' in c) return pic(c.key);
  const level = chosenOwn(s)?.preset.levels[0];
  return level ? <LevelPic kind={level.kind} /> : <FlatPic />;
}

const pic = (key: Key) =>
  key === 'flat' ? (
    <FlatPic />
  ) : key === 'ledIsland' ? (
    <LedIslandPic />
  ) : key === 'words' ? (
    <WordsPic />
  ) : key === 'band' ? (
    <LedBandPic />
  ) : (
    <LevelPic kind={key} />
  );

/** Kde předloha leží, když není na obou místech. */
const placeNote = (r: PresetRow) =>
  !r.projectId ? 'jen v prohlížeči' : r.browser ? 'vlastní' : 'z projektu';

export function Presets({ s }: { s: Session }) {
  const now = presetChoice(s);
  const here = browserOnlyPresets(s).length;
  return (
    <Section title="Jak má vypadat">
      <Grid>
        {BUILT_IN.filter(([key]) => key !== 'words' || wordsOn()).map(([key, name, note]) => (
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
        {ownPresetRows(s).map((r) => (
          <Tile
            key={r.key}
            testid={`ceiling-preset-own-${r.key}`}
            name={r.preset.name}
            note={placeNote(r)}
            pic={r.preset.levels[0] ? <LevelPic kind={r.preset.levels[0].kind} /> : <FlatPic />}
            on={'own' in now && now.own === r.key}
            run={() => choosePreset(s, { own: r.key })}
          />
        ))}
      </Grid>
      {here > 0 && (
        <div class="cm-tlac">
          <Act testid="ceiling-presets-to-project" run={() => addBrowserPresets(s)}>
            Přidat předlohy z prohlížeče do projektu ({here})
          </Act>
        </div>
      )}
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
