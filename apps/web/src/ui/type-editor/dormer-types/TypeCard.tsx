// Karta typu stěny nebo střechy (docs/maketa-editor-typu-ostatni.md 2.7): klik na obrázek otevře typ v okně, klik na
// název nabídne jiný typ.
import type { FieldRef } from '../../field-picture/parts.tsx';
import { Icon } from '../../icons/Icon.tsx';
import { Popover } from '../../kit/Popover.tsx';
import type { PieceType } from './pieces.ts';
import { svgHtml } from '../../kit/svg-html.ts';

const Thumb = ({ svg }: { svg: string }) => <span class="st-thumb" dangerouslySetInnerHTML={svgHtml(svg)} />;
const Text = ({ t }: { t: PieceType }) => (
  <span>
    <b>
      {t.mark} {t.name}
    </b>
    <small>{t.note}</small>
  </span>
);

export function TypeCard(
  p: FieldRef & {
    testid: string;
    label: string;
    value: PieceType | null;
    list: () => readonly PieceType[];
    /** Karta jen ukazuje (střecha jako hlavní) – typ se nevybírá. */
    fixed?: boolean;
    onOpen: (id: string) => void;
    onPick: (id: string) => void;
  },
) {
  const { value } = p;
  return (
    <div class="fp-row dc-field" data-k={p.k} data-v={p.v} data-testid={p.testid}>
      <span>{p.label}</span>
      <div class="dc-card">
        <button
          type="button"
          class="dc-open"
          data-testid={`${p.testid}-open`}
          title="Otevřít typ v editoru"
          aria-label={`${p.label}: otevřít typ ${value?.mark ?? ''} ${value?.name ?? ''}`}
          disabled={!value}
          onClick={() => value && p.onOpen(value.id)}
        >
          <Thumb svg={value?.thumb ?? ''} />
        </button>
        {p.fixed ? (
          <span class="dc-pick">{value && <Text t={value} />}</span>
        ) : (
          <Popover
            class="dc-pick"
            testid={`${p.testid}-pick`}
            title="Vybrat jiný typ"
            panelClass="ts-pop dc-list"
            card
            right
            button={
              <>
                {value ? <Text t={value} /> : <b>vyber typ</b>}
                <Icon name="chevron-down" size={12} />
              </>
            }
          >
            {(close) =>
              p.list().map((t) => (
                <button
                  key={t.id}
                  type="button"
                  class="dc-item"
                  aria-pressed={t.id === value?.id}
                  data-testid={`${p.testid}-${t.mark || t.id}`}
                  onClick={() => (close(), t.id !== value?.id && p.onPick(t.id))}
                >
                  <Thumb svg={t.thumb} />
                  <Text t={t} />
                </button>
              ))
            }
          </Popover>
        )}
      </div>
    </div>
  );
}
