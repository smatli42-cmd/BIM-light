// Seznam podkladů situace v info boxu (maketa SA1): shora dolů, zaškrtávátko, zdroj, síla; pořadí tažením za úchop
// nebo šipkami na něm. Zapnutí, síla a pořadí patří pohledu.
import {
  backdropName,
  CADASTRE,
  CONTOURS,
  contourStep,
  imageOfBackdrop,
  isDrawn,
  PLOTS,
  siteGraphics,
  viewBackdrops,
  STREETS,
  ADDRESSES,
  UTILITIES,
  ZONES,
  type Backdrop,
  type Model,
  type View,
} from '@bim-light/core';
import { useRef, useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { pickBackdrop } from '../../session/site-ui.ts';
import { Icon } from '../icons/Icon.tsx';
import { cz } from '../terrain/parts.tsx';

const IMAGE_FROM = {
  map: 'ZTM ČÚZK',
  cadastre: 'katastr nemovitostí',
  survey: 'technická mapa',
  network: 'technická mapa',
} as const;

/** Podklady bez sítí a přípojek: ty mají v info boxu vlastní skupiny. */
export const otherBackdrops = (m: Model, v: View): readonly Backdrop[] =>
  viewBackdrops(m, v).filter((b) => !imageOfBackdrop(m, b.id)?.layer && b.id !== UTILITIES && b.id !== ZONES);

const SHORT: Readonly<Record<string, string>> = {
  boundaries: 'parcely',
  numbers: 'čísla',
  survey: 'polohopis',
  cadastre: 'katastrální mapa',
  streets: 'ulice',
  photo: 'snímek',
  map: 'mapa',
};

/** „parcely, čísla, polohopis“: souhrn sbalené skupiny. */
export function shortNames(m: Model, v: View): string {
  const have = new Set(otherBackdrops(m, v).map((b) => rowKey(m, b.id)));
  const names = Object.entries(SHORT).flatMap(([k, t]) => (have.has(k) ? [t] : []));
  return `${names.slice(0, 3).join(', ')}${names.length > 3 ? '…' : ''}` || 'žádné';
}

/** Zdroj kresleného podkladu slovem. */
function drawnFrom(m: Model, v: View, id: string): string {
  if (id === CADASTRE) return m.site?.cadastre?.origin === 'cuzk' ? 'katastrální mapa' : 'vlastní';
  if (id === CONTOURS)
    return `z terénu, po ${cz(contourStep({ gx: siteGraphics(m, v) }), 2).replace(/,?0+$/, '')} m`;
  if (id === PLOTS) return 'podle vztahu ke stavbě';
  const origin =
    id === STREETS || id === ADDRESSES ? m.site?.names : m.site?.parcels.find((p) => p.origin === 'cuzk');
  return origin?.origin === 'cuzk' ? 'RÚIAN' : 'vlastní';
}

/** Zdroj podkladu; víc obrázků stejného druhu rozliší jejich rozměr. */
export function sourceOf(m: Model, v: View, id: string): string {
  if (isDrawn(id)) return drawnFrom(m, v, id);
  const i = imageOfBackdrop(m, id);
  const from = i?.origin === 'cuzk' ? (i.kind ? IMAGE_FROM[i.kind] : 'ortofoto ČÚZK') : 'vlastní obrázek';
  if (!i || (m.site?.images.filter((x) => x.kind === i.kind && x.layer === i.layer).length ?? 0) < 2)
    return from;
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

type RowGrip = ReturnType<ReturnType<typeof useRowDrag>['grip']>;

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

/** Klíč řádku pro testy: kreslený podklad, nebo druh obrázku. */
function rowKey(m: Model, id: string): string {
  const kind = imageOfBackdrop(m, id)?.kind;
  return isDrawn(id) ? id : kind === 'cadastre' ? 'cadastreImage' : (kind ?? 'photo');
}

/** Úchop řádku: tažení, nebo šipky. */
function Grip(p: { name: string; testid: string; step: (d: number) => void; on: RowGrip }) {
  return (
    <button
      type="button"
      class="sp-grip"
      aria-label={`Pořadí: ${p.name}`}
      title="Tažením nebo šipkami změníš pořadí"
      data-testid={p.testid}
      onKeyDown={(e) => {
        const step = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
        if (!step) return;
        e.preventDefault();
        e.stopPropagation();
        p.step(step);
      }}
      {...p.on}
    >
      <Icon name="grip" size={15} />
    </button>
  );
}

export function BackdropList({ s, v, picked }: { s: Session; v: View; picked: string | null }) {
  const rows = otherBackdrops(s.model, v);
  // Řádek seznamu → místo mezi všemi podklady i se sítěmi.
  const move = (id: string, to: number) => {
    const at = rows[Math.max(0, Math.min(rows.length - 1, to))]?.id;
    moveBackdrop(
      s,
      v,
      id,
      viewBackdrops(s.model, v).findIndex((b) => b.id === at),
    );
  };
  const { list, drag, grip } = useRowDrag(move);
  return (
    <div class="sp-list" ref={list} data-testid="site-backdrops">
      {rows.map((b, i) => {
        const name = backdropName(s.model, b.id);
        const at =
          drag?.to === i && drag.id !== b.id
            ? rows.findIndex((x) => x.id === drag.id) > i
              ? ' above'
              : ' below'
            : '';
        const key = rowKey(s.model, b.id);
        return (
          <div
            key={b.id}
            class={`sp-row${b.id === picked ? ' on' : ''}${drag?.id === b.id ? ' drag' : ''}${at}`}
            data-testid={`backdrop-${key}`}
          >
            <Grip
              name={name}
              testid={`backdrop-grip-${key}`}
              step={(d) => move(b.id, i + d)}
              on={grip(b.id, i)}
            />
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
              <small>{sourceOf(s.model, v, b.id)}</small>
            </button>
            <em>{isDrawn(b.id) && b.strength === 100 ? '' : `${b.strength} %`}</em>
          </div>
        );
      })}
    </div>
  );
}
