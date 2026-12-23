// Seznam podkladů situace v info boxu (maketa SA1): shora dolů, zaškrtávátko, zdroj, síla; pořadí tažením za úchop
// nebo šipkami na něm. Zapnutí, síla a pořadí patří pohledu.
import {
  backdropName,
  BOUNDARIES,
  imageOfBackdrop,
  NUMBERS,
  viewBackdrops,
  type Backdrop,
  type Model,
  type View,
} from '@bim-light/core';
import { useRef, useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { pickBackdrop } from '../../session/site-ui.ts';
import { Icon } from '../icons/Icon.tsx';

const isLine = (id: string) => id === NUMBERS || id === BOUNDARIES;

/** Zdroj podkladu; víc snímků rozliší jejich rozměr. */
export function sourceOf(m: Model, id: string): string {
  if (isLine(id)) return m.site?.parcels.some((p) => p.origin === 'cuzk') ? 'RÚIAN' : 'vlastní';
  const i = imageOfBackdrop(m, id);
  const from = i?.origin === 'cuzk' ? 'ortofoto ČÚZK' : 'vlastní obrázek';
  if (!i || (m.site?.images.length ?? 0) < 2) return from;
  return `${i.origin === 'cuzk' ? 'ČÚZK' : 'vlastní'}, ${Math.round(i.box.x1 - i.box.x0)} × ${Math.round(i.box.y1 - i.box.y0)} m`;
}

export const setBackdrop = (s: Session, v: View, id: string, patch: Partial<Backdrop>) =>
  s.run('situace.setBackdrops', {
    viewId: v.id,
    backdrops: viewBackdrops(s.model, v).map((b) => ({ id: b.id, ...(b.id === id && patch) })),
  });

/** Přesune podklad na místo `to` (0 = nahoře). */
export function moveBackdrop(s: Session, v: View, id: string, to: number) {
  const ids = viewBackdrops(s.model, v).map((b) => b.id);
  const from = ids.indexOf(id);
  const at = Math.max(0, Math.min(ids.length - 1, to));
  if (from < 0 || at === from) return;
  ids.splice(at, 0, ...ids.splice(from, 1));
  s.run('situace.setBackdrops', { viewId: v.id, backdrops: ids.map((x) => ({ id: x })) });
}

/** Tažení úchopu: řádek pod myší = nové místo, zapíše se až po puštění. */
function useRowDrag(drop: (id: string, to: number) => void) {
  const list = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<{ id: string; to: number } | null>(null);
  const rowAt = (y: number) => {
    const rows = [...(list.current?.children ?? [])];
    const under = rows.findIndex((r) => y < r.getBoundingClientRect().bottom);
    return under < 0 ? rows.length - 1 : under;
  };
  const grip = (id: string, index: number) => ({
    onPointerDown: (e: PointerEvent) => {
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
      setDrag({ id, to: index });
    },
    onPointerMove: (e: PointerEvent) => drag && setDrag({ id, to: rowAt(e.clientY) }),
    onPointerUp: () => {
      if (drag) drop(drag.id, drag.to);
      setDrag(null);
    },
    onPointerCancel: () => setDrag(null),
  });
  return { list, drag, grip };
}

export function BackdropList({ s, v, picked }: { s: Session; v: View; picked: string | null }) {
  const rows = viewBackdrops(s.model, v);
  const { list, drag, grip } = useRowDrag((id, to) => moveBackdrop(s, v, id, to));
  return (
    <div class="sp-list" ref={list} data-testid="site-backdrops">
      {rows.map((b, i) => {
        const name = backdropName(b.id);
        const at =
          drag?.to === i && drag.id !== b.id
            ? rows.findIndex((x) => x.id === drag.id) > i
              ? ' above'
              : ' below'
            : '';
        const key = isLine(b.id) ? b.id : 'photo';
        return (
          <div
            key={b.id}
            class={`sp-row${b.id === picked ? ' on' : ''}${drag?.id === b.id ? ' drag' : ''}${at}`}
            data-testid={`backdrop-${key}`}
          >
            <button
              type="button"
              class="sp-grip"
              aria-label={`Pořadí: ${name}`}
              title="Tažením nebo šipkami změníš pořadí"
              data-testid={`backdrop-grip-${key}`}
              onKeyDown={(e) => {
                const step = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
                if (!step) return;
                e.preventDefault();
                e.stopPropagation();
                moveBackdrop(s, v, b.id, i + step);
              }}
              {...grip(b.id, i)}
            >
              <Icon name="grip" size={15} />
            </button>
            <input
              type="checkbox"
              aria-label={name}
              checked={b.visible}
              data-testid={`backdrop-on-${key}`}
              onChange={(e) => setBackdrop(s, v, b.id, { visible: e.currentTarget.checked })}
            />
            <button
              type="button"
              class="sp-name"
              data-testid={`backdrop-name-${key}`}
              onClick={() => pickBackdrop(s, b.id)}
            >
              <b>{name}</b>
              <small>{sourceOf(s.model, b.id)}</small>
            </button>
            <em>{isLine(b.id) && b.strength === 100 ? '' : `${b.strength} %`}</em>
          </div>
        );
      })}
    </div>
  );
}
