// Vzhled výkazu: podoba (tabulka / karty) obrázkem a obrázek prvku – zapnout, měřítko, kóty, strana pohledu. Co jde
// zvolit, říká zdroj výkazu (schedule/picture.ts); každá změna je příkaz schedule.update.
import {
  NO_DIMS,
  pictureSettings,
  SCHEDULE_SOURCE_DEFS,
  type PictureOption,
  type ScheduleDef,
  type SchedulePicture,
} from '@bim-light/core';
import { listHidden } from '../../session/fixture-list.ts';
import { ScaleSelect } from '../ScaleSelect.tsx';
import { Tiles, type Tile } from '../type-editor/shell/inputs.tsx';

type Update = (p: Record<string, unknown>) => void;

const icon = (body: string) =>
  `<svg viewBox="0 0 72 44" width="72" height="44" fill="none" stroke="currentColor" stroke-width="1.2">${body}</svg>`;
/** Okénko se značkou otevírání: totéž v obou podobách, jen jinak velké. */
const win = (x: number, y: number, w: number, h: number) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}"/><path stroke-width=".8" d="M${x + w} ${y}L${x} ${y + h / 2}L${x + w} ${y + h}"/>`;
const TABLE = icon(
  '<rect x="3" y="3" width="66" height="38"/><path d="M3 11H69M3 26H69M15 3V41M30 3V41M50 3V41"/>' +
    win(19.5, 13, 6, 11) +
    win(18, 28, 9, 11),
);
const card = (x: number) =>
  `<rect x="${x}" y="3" width="30" height="38"/><path d="M${x} 9H${x + 30}M${x} 29H${x + 30}M${x} 35H${x + 30}M${x + 11} 29V41"/>` +
  win(x + 9, 11.5, 12, 15);
const FORMS: readonly Tile[] = [
  ['table', 'Tabulka', TABLE],
  ['cards', 'Karty', icon(card(3) + card(39))],
];

function Seg(p: {
  label: string;
  testid: string;
  value: string;
  items: readonly PictureOption[];
  onPick: (key: string) => void;
}) {
  return (
    <div class="schedule-choice">
      <span class="muted">{p.label}</span>
      <div class="seg" role="group" aria-label={p.label}>
        {p.items.map((o) => (
          <button
            key={o.key}
            type="button"
            data-testid={`${p.testid}-${o.key}`}
            aria-pressed={o.key === p.value}
            onClick={() => o.key !== p.value && p.onPick(o.key)}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function PictureRows({ def, pic, update }: { def: ScheduleDef; pic: SchedulePicture; update: Update }) {
  const source = SCHEDULE_SOURCE_DEFS[def.source].picture;
  if (!source) return null;
  const set = (picture: Partial<SchedulePicture>) => update({ picture });
  const dims = [{ key: NO_DIMS, label: 'bez' }, ...source.dims];
  return (
    <>
      <label class="field-row">
        <span>Měřítko</span>
        <ScaleSelect testid="schedule-picture-scale" value={pic.scale} onPick={(scale) => set({ scale })} />
      </label>
      {source.dims.length > 0 && (
        <Seg
          label="Kóty šířky a výšky"
          testid="schedule-picture-dims"
          value={pic.dims}
          items={dims}
          onPick={(key) => set({ dims: key })}
        />
      )}
      {source.sides.length > 1 && (
        <label class="field-row">
          <span>Pohled</span>
          <select
            data-testid="schedule-picture-side"
            value={pic.side}
            onChange={(e) => set({ side: e.currentTarget.value })}
          >
            {source.sides.map((o) => (
              <option key={o.key} value={o.key}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
      )}
    </>
  );
}

export function LookSettings({ def, update }: { def: ScheduleDef; update: Update }) {
  const pic = pictureSettings(SCHEDULE_SOURCE_DEFS[def.source], def);
  if (listHidden(def.source)) return null;
  // Bez obrázku nemají karty smysl; výkazy stěn, ploch a materiálů zůstávají tabulkou.
  if (!pic && def.form !== 'cards') return null;
  return (
    <fieldset class="schedule-look" data-testid="schedule-look">
      <Tiles
        k="form"
        label="Podoba"
        testid="schedule-form"
        cols={2}
        items={FORMS}
        value={def.form ?? 'table'}
        onPick={(form) => update({ form })}
      />
      {pic && (
        <label class="check">
          <input
            type="checkbox"
            data-testid="schedule-picture-on"
            checked={pic.on}
            onChange={(e) => update({ picture: { on: e.currentTarget.checked } })}
          />
          Obrázek prvku
        </label>
      )}
      {pic?.on && <PictureRows def={def} pic={pic} update={update} />}
    </fieldset>
  );
}
