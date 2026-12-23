// Pruh nad náhledem Editoru typů (záložky pohledů, Zevnitř / Zvenku nebo nástroje otevřené sekce) a věta pod ním.
import type { ComponentChildren } from 'preact';
import type { FieldHint } from '../../field-picture/active-field.ts';
import { Icon } from '../../icons/Icon.tsx';
import type { StageTools, TypeView } from './types.ts';

interface BarProps {
  readonly views: readonly TypeView[];
  readonly shown: string;
  /** Pohled přepnulo pole pod myší. */
  readonly byField: boolean;
  readonly onView: (id: string) => void;
  readonly outside: boolean;
  /** null = druh typu strany nemá, přepínač se neukáže. */
  readonly onSide: ((outside: boolean) => void) | null;
  readonly tools: StageTools | null;
  readonly aside?: ComponentChildren;
}

type SideProps = { outside: boolean; onSide: (outside: boolean) => void };

function Sides({ outside, onSide }: SideProps) {
  return (
    <span class="fp-seg" role="group" aria-label="Strana pohledu">
      {[false, true].map((o) => (
        <button
          key={String(o)}
          type="button"
          class="fp-seg-b"
          aria-pressed={o === outside}
          data-testid={o ? 'type-side-outside' : 'type-side-inside'}
          onClick={() => onSide(o)}
        >
          {o ? 'Zvenku' : 'Zevnitř'}
        </button>
      ))}
    </span>
  );
}

export function Bar(p: BarProps) {
  return (
    <div class={`ts-bar${p.tools ? ' tools' : ''}`}>
      <span class={`fp-seg ts-tabs${p.byField ? ' hot' : ''}`} role="group" aria-label="Pohled náhledu">
        {p.views.map((v) => (
          <button
            key={v.id}
            type="button"
            class="fp-seg-b"
            aria-pressed={v.id === p.shown}
            data-testid={`type-view-${v.id}`}
            onClick={() => p.onView(v.id)}
          >
            {v.label}
          </button>
        ))}
      </span>
      {p.tools ? (
        <span class="ts-tools" role="toolbar" aria-label={p.tools.hint[0]}>
          {p.tools.bar()}
        </span>
      ) : (
        (p.aside ?? (p.onSide && <Sides outside={p.outside} onSide={p.onSide} />))
      )}
    </div>
  );
}

/** Strana pohledu u popisku obrázku, když místo přepínače stojí nástroje. */
export function SideCaption({ outside, onSide, from }: SideProps & Pick<StageTools, 'from'>) {
  return (
    <button
      type="button"
      class="ts-side"
      data-testid={outside ? 'type-side-inside' : 'type-side-outside'}
      title={outside ? 'Ukázat zevnitř' : 'Ukázat zvenku (zrcadlově)'}
      onClick={() => onSide(!outside)}
    >
      pohled {from && `${from}, `}
      {outside ? 'zvenku' : 'zevnitř'}
      <Icon name="cad-mirror" size={13} />
    </button>
  );
}

/** Věta pod náhledem: pole pod myší, jinak nástroje otevřené sekce, popisek sekce nebo obecná. */
export function Sentence(p: { hint: FieldHint | null; tool: FieldHint | null; idle?: ComponentChildren }) {
  const rest = p.hint ?? p.tool;
  return (
    <div
      class={`ts-hint${p.hint ? ' on' : ''}`}
      data-testid="type-hint"
      title={p.tool && !p.hint ? p.tool.join(' – ') : undefined}
    >
      {rest ? (
        <>
          <b>{rest[0]}</b> – {rest[1]}
        </>
      ) : (
        (p.idle ?? (
          <>
            <b>Najeď na pole</b> – náhled ukáže, čeho se týká. Kótu v náhledu přepíšeš kliknutím.
          </>
        ))
      )}
    </div>
  );
}
