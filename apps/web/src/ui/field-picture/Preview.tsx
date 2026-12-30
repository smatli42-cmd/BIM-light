// Připnutý náhled panelu (maketa panelu trámů, varianta A): jeden obrázek pod hlavou, záložky volí pohled,
// najetí nebo kurzor v poli ho přepne na pohled, ve kterém je pole vidět, a jeho míru zvýrazní oranžově
// (data-d v obrázku → třída hot). Po odjetí se vrátí zvolená záložka.
import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { useActiveField } from './FieldScope.tsx';
import { svgHtml } from '../kit/svg-html.ts';

export interface Layer {
  readonly id: string;
  /** Název záložky; bez něj je pohled vidět jen při najetí na své pole. */
  readonly tab?: string;
  /** Obrázek (SVG) – počítá se, až když je pohled vidět. */
  readonly svg: () => string;
  /** Popis vedle obrázku (průřez: rozměry, osa, natočení). */
  readonly legend?: ComponentChildren;
}

/** Pohled, který je vidět: podle aktivního pole, jinak zvolená záložka, jinak první. */
export function shownLayer(layers: readonly Layer[], tab: string, view: string | null): Layer | undefined {
  const by = (id: string | null) => layers.find((l) => l.id === id);
  return by(view) ?? by(tab) ?? layers[0];
}

/** Patří díl s klíči `d` („fw fd“) některému ze zvýrazněných polí? */
export const isHot = (d: string | null, on: ReadonlySet<string>): boolean =>
  (d ?? '').split(' ').some((k) => k !== '' && on.has(k));

/** SVG se zvýrazněnými mírami `keys`. */
export function Figure({
  svg,
  keys,
  class: cls,
  zoom = 1,
}: {
  svg: string;
  keys?: readonly string[];
  class?: string;
  zoom?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const hot = (keys ?? []).join(' ');
  useLayoutEffect(() => {
    const on = new Set(hot.split(' '));
    for (const el of ref.current?.querySelectorAll('[data-d]') ?? [])
      el.classList.toggle('hot', isHot(el.getAttribute('data-d'), on));
  }, [svg, hot]);
  return (
    <span
      ref={ref}
      class={`fp-figure ${cls ?? ''}`}
      style={zoom === 1 ? undefined : { transform: `scale(${zoom})` }}
      dangerouslySetInnerHTML={svgHtml(svg)}
    />
  );
}

export function Preview(p: { layers: readonly Layer[]; tab: string; onTab: (id: string) => void }) {
  const field = useActiveField();
  const l = shownLayer(p.layers, p.tab, field?.view ?? null);
  if (!l) return null;
  // Pohled přepnulo pole pod myší, ne záložka (info panel okna ho ukáže oranžově jako míru).
  const byField = field?.view === l.id;
  return (
    <div class="fp-preview" data-testid="fp-preview" data-view={l.id} data-by={byField ? 'field' : 'tab'}>
      <div class={`fp-stage${l.legend ? ' two' : ''}`}>
        <Figure svg={l.svg()} keys={field?.keys ?? []} />
        {l.legend && <div class="fp-legend">{l.legend}</div>}
      </div>
      <div class="fp-tabs">
        <span class="fp-seg" role="group" aria-label="Pohled náhledu">
          {p.layers
            .filter((x) => x.tab)
            .map((x) => (
              <button
                key={x.id}
                type="button"
                class="fp-seg-b"
                aria-pressed={x.id === l.id}
                data-testid={`fp-tab-${x.id}`}
                onClick={() => p.onTab(x.id)}
              >
                {x.tab}
              </button>
            ))}
        </span>
      </div>
    </div>
  );
}
