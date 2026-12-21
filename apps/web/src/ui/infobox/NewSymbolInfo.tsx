// Info box nástroje Značka (maketa docs/maketa-znacky-2d.md kap. 2; Z2, ?flags=znacky-menu): vzorové tlačítko
// s náhledem, názvem a velikostí (▾ otevře Knihovna › Značky 2D), Naposledy použité (4 náhledy, klik = zvolit)
// a „Všechny značky…“. Pole Poměr, Natočení a Skupina (kap. 2) platí pro další vložené značky.
import { symbolLibrary } from '@bim-light/core';
import { libraryUi, openLibrary, setLibraryUi } from '../../session/library-state.ts';
import type { Session } from '../../session/session.ts';
import { SymbolPreview } from '../library/SymbolPreview.tsx';
import { NumberInput } from '../NumberInput.tsx';
import { Section } from './Section.tsx';

/** Poměr, Natočení (°) a Skupina anotací pro další vkládané značky. */
function PlaceFields({ s }: { s: Session }) {
  const ui = libraryUi(s);
  const layers = Object.values(s.model.display.layers).filter((l) => l.kind === 'annotation');
  return (
    <div class="fields">
      <label>
        Poměr
        <NumberInput
          testid="symbol-scale"
          value={ui.symScale}
          onSet={(v) => v > 0 && setLibraryUi(s, { symScale: v })}
        />
      </label>
      <label>
        Natočení (°)
        <NumberInput
          testid="symbol-angle"
          value={ui.symAngle}
          onSet={(v) => setLibraryUi(s, { symAngle: v % 360 })}
        />
      </label>
      <label>
        Skupina
        <select
          data-testid="symbol-layer"
          value={ui.symLayer ?? ''}
          onChange={(e) => setLibraryUi(s, { symLayer: e.currentTarget.value || null })}
        >
          <option value="">podle značky (štafáž / 2D kresba)</option>
          {layers.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

const RECENT_SHOWN = 4;

export function NewSymbolInfo({ s }: { s: Session }) {
  const ui = libraryUi(s);
  const all = symbolLibrary(s.model).symbols;
  const chosen = all.find((x) => x.id === ui.chosen) ?? all[0];
  const recent = ui.recent.flatMap((id) => all.filter((x) => x.id === id)).slice(0, RECENT_SHOWN);
  return (
    <Section
      title="Značka 2D"
      info="Klik = bod vložení, druhý klik = natočení. Shift+Z znovu = okno Značky 2D."
    >
      <button
        type="button"
        class="sym-sample"
        data-testid="symbol-sample"
        onClick={() => openLibrary(s, 'symbols')}
      >
        <span class="sym-sample-prev">{chosen && <SymbolPreview model={s.model} blockId={chosen.id} />}</span>
        <span class="sym-sample-text">
          <strong>{chosen?.name ?? 'Žádná značka'}</strong>
          {chosen && <span class="muted">{`${chosen.width} × ${chosen.height} mm`}</span>}
        </span>
        <span aria-hidden="true">▾</span>
      </button>
      <PlaceFields s={s} />
      {recent.length > 0 && <p class="muted sym-recent-head">Naposledy použité</p>}
      <div class="sym-recent">
        {recent.map((x) => (
          <button
            key={x.id}
            type="button"
            title={x.name}
            class={x.id === chosen?.id ? 'sel' : ''}
            data-testid={`symbol-recent-${x.id}`}
            onClick={() => setLibraryUi(s, { chosen: x.id })}
          >
            <SymbolPreview model={s.model} blockId={x.id} />
          </button>
        ))}
      </div>
      <button type="button" class="btn" data-testid="symbol-all" onClick={() => openLibrary(s, 'symbols')}>
        Všechny značky…
      </button>
    </Section>
  );
}
