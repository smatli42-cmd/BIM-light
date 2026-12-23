// Velký náhled Editoru typů (docs/maketa-editor-typu.md 3 a pravidla 1, 2): záložky pohledů, Zevnitř / Zvenku,
// obrázek přes celou plochu a věta k poli. Aktivní pole přepne pohled a zvýrazní svou míru; opačně najetí na
// díl ohlásí jeho klíče, klik na kótu ji přepíše na místě a klik na díl otevře jeho sekci.
import type { ComponentChildren, RefObject } from 'preact';
import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { FieldHint } from '../../field-picture/active-field.ts';
import { useActiveField } from '../../field-picture/FieldScope.tsx';
import { Figure } from '../../field-picture/Preview.tsx';
import { DimEdit } from './DimEdit.tsx';
import { useTurn } from './orbit.ts';
import { Bar, Sentence, SideCaption } from './PreviewBar.tsx';
import { tokens } from './keys.ts';
import type { DimEditing, DimField, StageSize, StageTools, Turn, TypeView } from './types.ts';

export interface PreviewProps {
  /** Předmět náhledu: stejný objekt = stejný obrázek (překreslí se jen při změně typu). */
  readonly subject: object;
  readonly views: readonly TypeView[];
  readonly view: string;
  readonly onView: (id: string) => void;
  readonly outside: boolean;
  /** null = druh typu strany nemá, přepínač se neukáže. */
  readonly onSide: ((outside: boolean) => void) | null;
  /** Věta, když žádné pole není aktivní (bez ní obecná). */
  readonly idle?: ComponentChildren;
  readonly help: Readonly<Record<string, FieldHint>>;
  /** Pole, které patří kótě s klíči `d` (null = kóta se nepřepisuje). */
  readonly field: (d: string) => DimField | null;
  readonly edit: DimEditing | null;
  readonly onEdit: (e: DimEditing | null) => void;
  readonly onDraft: (id: string, v: number | null) => void;
  /** Díl pod myší (null = žádný) a klik na díl. */
  readonly onOver: (d: string | null) => void;
  readonly onPart: (d: string) => void;
  /** Úprava přímo v náhledu (otevřená sekce ji má). */
  readonly tools: StageTools | null;
  /** Vlastní ovládání vpravo v liště pohledů (na kterém kusu se popiska ukazuje). */
  readonly aside?: ComponentChildren;
}

/** px makety na 1 px obrazovky: obrázky jsou v rem (1 rem = 12 px makety), rostou s velikostí rozhraní. */
const perPx = () => 12 / (parseFloat(getComputedStyle(document.documentElement).fontSize) || 12);
const PAD = { w: 16, h: 8 };

function useStage() {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<StageSize | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => {
      const k = perPx();
      const w = Math.max(160, Math.round(el.clientWidth * k) - PAD.w);
      const h = Math.max(140, Math.round(el.clientHeight * k) - PAD.h);
      setSize((o) => (o?.w === w && o.h === h ? o : { w, h }));
    };
    read();
    const watch = new ResizeObserver(read);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return { ref, size };
}

/** Obrázek pohledu; rozepsaná hodnota, se kterou se kreslit nedá, nechá poslední dobrý. */
function usePicture(
  p: PreviewProps,
  view: TypeView | undefined,
  size: StageSize | null,
  turn: Turn | undefined,
): string {
  const last = useRef('');
  return useMemo(() => {
    if (!view || !size || view.body) return '';
    try {
      const svg = view.draw(size, p.outside, turn);
      if (!svg.includes('NaN')) last.current = svg;
    } catch (e) {
      console.warn('Náhled typu nejde nakreslit', e);
    }
    return last.current;
  }, [p.subject, view?.id, view?.state, size, p.outside, turn]);
}

/** Kóta, na kterou se kliklo: vstup pod popiskem (u spodního okraje nad ním). */
function editAt(stage: HTMLElement, el: Element, d: string, field: DimField): DimEditing {
  const box = stage.getBoundingClientRect();
  const label = (el.querySelector('text') ?? el).getBoundingClientRect();
  const rem = 12 / perPx();
  const [half, drop] = [5 * rem, 3.2 * rem];
  const x = label.left + label.width / 2 - box.left;
  const y = label.top + label.height / 2 - box.top;
  // Bublina pod vstupem smí přes větu pod náhledem, ne přes okraj okna.
  const above = y + drop + 3.9 * rem > box.height;
  return {
    d,
    field,
    x: Math.max(half, Math.min(box.width - half, x)),
    y: above ? Math.max(1.5 * rem, y - drop) : y + drop,
    above,
  };
}

const partOf = (t: EventTarget | null) => (t instanceof Element ? t.closest('[data-d]') : null);

/** Díl pod myší a klik na díl nebo kótu; `skip` = klik, který nic nevybírá (konec otáčení). */
function useParts(p: PreviewProps, stage: RefObject<HTMLDivElement | null>, skip: () => boolean) {
  const [over, setOver] = useState<string | null>(null);
  const move = (d: string | null) => {
    if (d === over) return;
    setOver(d);
    p.onOver(d);
  };
  const click = (e: MouseEvent) => {
    if (skip()) return;
    const el = partOf(e.target);
    const d = el?.getAttribute('data-d');
    if (!el || !d || !stage.current) return;
    const field = el.classList.contains('d') ? p.field(d) : null;
    if (field) p.onEdit(editAt(stage.current, el, d, field));
    else p.onPart(d);
  };
  return {
    over,
    hint: over ? (p.help[over] ?? p.help[tokens(over)[0] ?? ''] ?? null) : null,
    on: {
      onPointerOver: (e: PointerEvent) => move(partOf(e.target)?.getAttribute('data-d') ?? null),
      onPointerLeave: () => move(null),
      onClick: click,
    },
  };
}

export function ShellPreview(p: PreviewProps) {
  const active = useActiveField();
  const { ref, size } = useStage();
  const view =
    p.views.find((v) => v.id === active?.view) ?? p.views.find((v) => v.id === p.view) ?? p.views[0];
  const id = view?.id ?? '';
  const spin = useTurn(!!view?.turns, p.outside);
  const parts = useParts(p, ref, spin.turned);
  const svg = usePicture(p, view, size, spin.turn);
  const tools = p.tools?.view === id ? p.tools : null;
  const side = { outside: p.outside, onSide: p.onSide };
  return (
    <div
      class="ts-preview"
      data-testid="type-preview"
      data-view={id}
      data-side={p.outside ? 'outside' : 'inside'}
    >
      <Bar
        views={p.views}
        shown={id}
        byField={active?.view != null && id === active.view}
        onView={p.onView}
        {...side}
        tools={tools}
        aside={p.aside}
      />
      <div class={`ts-stage live-picture${view?.turns ? ' turns' : ''}`} ref={ref} {...spin.on} {...parts.on}>
        {view?.body ? (
          <div class="ts-own">{view.body()}</div>
        ) : (
          <Figure svg={svg} keys={active?.keys ?? tokens(parts.over)} zoom={spin.zoom} />
        )}
        {tools && size && <div class="ts-layer">{tools.layer(size, p.outside)}</div>}
        {tools && p.onSide && <SideCaption outside={p.outside} onSide={p.onSide} from={tools.from} />}
        {p.edit && <DimEdit e={p.edit} view={id} onDraft={p.onDraft} onDone={() => p.onEdit(null)} />}
      </div>
      <Sentence hint={active?.hint ?? parts.hint} tool={tools?.hint ?? null} idle={p.idle} />
    </div>
  );
}
