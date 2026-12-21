// Info box nástroje vkládání nábytku z knihovny (maketa docs/maketa-moje-atypy.md bod 3, obrazovka Vlozeni;
// A5b-1, ?flags=moje-atypy): Vkládaný kus (náhled, název, rozměry), Knihovna…, Naposledy použité, Natočení
// a Nad podlahou. Mezerník otočí o 90°, Esc ukončí.
import { summarizeAtypEntry } from '@bim-light/core';
import { atypLibraryState, atypPlacing } from '../../session/atyp-library.ts';
import { chooseFurniture, furnitureUi, setFurnitureUi } from '../../session/furniture-library-state.ts';
import { openLibrary } from '../../session/library-state.ts';
import type { Session } from '../../session/session.ts';
import { useAtypLibrary } from '../atyp-library/use-library.ts';
import { FurniturePreview } from '../library/furniture/FurniturePreview.tsx';
import { Icon } from '../icons/Icon.tsx';
import { NumberInput } from '../NumberInput.tsx';
import { Section } from './Section.tsx';

const mm = (n: number) => Math.round(n).toLocaleString('cs-CZ');

function Recent({ s }: { s: Session }) {
  const st = atypLibraryState();
  const ui = furnitureUi(s);
  const recent = ui.recent.flatMap((id) => st.entries.get(id) ?? []).slice(0, 4);
  if (!recent.length) return null;
  return (
    <>
      <p class="muted">Naposledy použité</p>
      <div class="furn-recent">
        {recent.map((e) => (
          <button
            key={e.id}
            type="button"
            class="btn"
            title={e.name}
            data-testid="furn-recent"
            onClick={() => chooseFurniture(s, e.id)}
          >
            <FurniturePreview entry={e} view="3d" />
          </button>
        ))}
      </div>
    </>
  );
}

function Current({ s }: { s: Session }) {
  const e = atypPlacing();
  const sz = e ? summarizeAtypEntry(e).size : null;
  return (
    <>
      <p class="muted">Vkládaný kus</p>
      <div
        class="furn-cur"
        data-testid="furn-place-name"
        title={sz ? `${mm(sz.width)} × ${mm(sz.depth)} × ${mm(sz.height)} mm` : ''}
      >
        <span class="furn-thumb">{e && <FurniturePreview entry={e} view="3d" />}</span>
        <span>
          <strong>{e?.name ?? 'nic nevybráno'}</strong>
          <br />
          <span class="muted">{e ? `Moje atypy · ${e.category}` : 'vyber kus v okně Knihovna'}</span>
        </span>
      </div>
      <button
        type="button"
        class="btn"
        data-testid="furn-open-library"
        onClick={() => openLibrary(s, 'furniture')}
      >
        <Icon name="library" size={16} /> Knihovna…
      </button>
    </>
  );
}

export function NewFurnitureInfo({ s }: { s: Session }) {
  useAtypLibrary();
  const ui = furnitureUi(s);
  return (
    <Section title="Nábytek – vkládání z knihovny" testid="furn-place">
      <Current s={s} />
      <Recent s={s} />
      <div class="fields">
        <label>
          Natočení (°)
          <NumberInput
            testid="furn-turn"
            value={ui.turn}
            onSet={(v) => setFurnitureUi(s, { turn: ((v % 360) + 360) % 360 })}
          />
        </label>
        <label>
          Nad podlahou
          <NumberInput testid="furn-lift" value={ui.lift} onSet={(v) => setFurnitureUi(s, { lift: v })} />
        </label>
      </div>
      <p class="muted">Kus visí na kurzoru, klik ho vloží. Mezerník otočí o 90°, Esc končí.</p>
    </Section>
  );
}
