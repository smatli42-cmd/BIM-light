// Výběry vlastností čáry s náhledem v každé položce (ED2b): tloušťka v mm (proužek ve skutečné tloušťce),
// typ čáry (základní typ ISO 128 a pod ním odsazené varianty, `LINE_TYPE_GROUPS`), barva a hladina. Hodnota
// null = „Dle hladiny“ u kresby, „podle stylu“ u hladiny samotné (`nullLabel`). Stejné výběry všude: info box,
// panel Vlastnosti a Hladiny v okně Editoru 2D, Nastavení zobrazení.
import { LINE_TYPE_GROUPS, LINE_TYPE_LIBRARY, lineTypeShortName, type LineType } from '@bim-light/core';
import type { ComponentChildren } from 'preact';
import type { Session } from '../../session/session.ts';
import { LineTypeSwatch } from '../LineTypeSwatch.tsx';
import { LINE_PALETTE, mm, widthOf, WidthSwatch } from '../infobox/LineLook.tsx';
import { PreviewSelect, type PreviewOption } from './PreviewSelect.tsx';

/** Barvy ke kliknutí: černá je pevná (na tmavém podkladu se jen zobrazí světle), pak paleta. */
export const PICK_COLORS: readonly { color: string; name: string }[] = [
  { color: '#000000', name: 'Černá' },
  ...LINE_PALETTE.flatMap((c) => (c.color ? [{ color: c.color, name: c.name }] : [])),
];

const BY_LAYER = 'Dle hladiny';
/** Náhled typu čáry ve výběru: 90 px, 2,2 px na mm papíru – i čerchovaná (perioda 15,5 mm) ukáže dvě periody. */
const SW = 90;
const SW_K = 2.2;

function withNull<T>(nullLabel: string | null, opts: PreviewOption<T | null>[], preview?: ComponentChildren) {
  return nullLabel === null ? opts : [{ value: null, label: nullLabel, preview }, ...opts];
}

/** Tloušťka v mm z tabulky per (řada ISO 128); null = Dle hladiny. */
export function WidthPicker(p: {
  s: Session;
  value: number | null | undefined;
  testid: string;
  nullLabel?: string | null;
  on: (pen: number | null) => void;
}) {
  const pens = p.s.model.display.penTable.pens.map((x) => x.pen);
  const opts = pens.map((n) => ({
    value: n as number | null,
    label: mm(widthOf(p.s, n)),
    preview: <WidthSwatch width={widthOf(p.s, n)} color={null} />,
  }));
  return (
    <PreviewSelect
      value={p.value}
      label="Tloušťka čáry"
      testid={p.testid}
      options={withNull(
        p.nullLabel === undefined ? BY_LAYER : p.nullLabel,
        opts,
        <WidthSwatch width={null} color={null} />,
      )}
      on={p.on}
    />
  );
}

/**
 * Typ čáry: základní typy ISO 128 a pod nimi odsazené varianty; null = Dle hladiny. `extra` = zvláštní volby
 * před typy (Nastavení zobrazení: „typ čáry prvku“).
 */
export function LineTypePicker<V extends string = LineType>(p: {
  value: V | LineType | null | undefined;
  testid: string;
  nullLabel?: string | null;
  extra?: readonly PreviewOption<V | LineType | null>[];
  disabled?: boolean;
  on: (t: V | LineType | null) => void;
}) {
  const opts: PreviewOption<V | LineType | null>[] = LINE_TYPE_GROUPS.flatMap((g, i) => [
    {
      value: g.base,
      label: `${LINE_TYPE_LIBRARY[g.base].name} (ISO ${LINE_TYPE_LIBRARY[g.base].iso})`,
      preview: <LineTypeSwatch lineType={g.base} width={SW} pxPerMm={SW_K} />,
      title: LINE_TYPE_LIBRARY[g.base].use,
      sep: i > 0,
    },
    ...g.variants.map((t) => ({
      value: t,
      label: lineTypeShortName(t),
      preview: <LineTypeSwatch lineType={t} width={SW} pxPerMm={SW_K} />,
      title: `${LINE_TYPE_LIBRARY[t].name}: ${LINE_TYPE_LIBRARY[t].use}`,
      indent: true,
    })),
  ]);
  return (
    <PreviewSelect
      value={p.value}
      label="Typ čáry"
      testid={p.testid}
      options={withNull(p.nullLabel === undefined ? BY_LAYER : p.nullLabel, [...(p.extra ?? []), ...opts])}
      disabled={p.disabled ?? false}
      on={p.on}
    />
  );
}

const Dot = ({ color }: { color: string | null }) => (
  <span
    class={`pv-color${color === null ? ' none' : ''}`}
    style={color ? { background: color } : undefined}
    aria-hidden="true"
  />
);

/** Barva: Dle hladiny, černá, paleta; vedle vlastní barva. */
export function ColorPicker(p: {
  value: string | null | undefined;
  testid: string;
  nullLabel?: string | null;
  on: (c: string | null) => void;
}) {
  const known = PICK_COLORS.some((c) => c.color === p.value);
  const opts: PreviewOption<string | null>[] = [
    ...PICK_COLORS.map((c) => ({
      value: c.color as string | null,
      label: c.name,
      preview: <Dot color={c.color} />,
    })),
    ...(p.value && !known
      ? [{ value: p.value as string | null, label: p.value, preview: <Dot color={p.value} /> }]
      : []),
  ];
  return (
    <span class="pv-color-row">
      <PreviewSelect
        value={p.value}
        label="Barva čáry"
        testid={p.testid}
        options={withNull(p.nullLabel === undefined ? BY_LAYER : p.nullLabel, opts, <Dot color={null} />)}
        on={p.on}
      />
      <input
        type="color"
        title="Vlastní barva"
        data-testid={`${p.testid}-own`}
        value={p.value ?? '#000000'}
        onChange={(e) => p.on(e.currentTarget.value)}
      />
    </span>
  );
}

/** Hladina = skupina anotací (barva hladiny jako tečka); `empty` = položka bez hladiny (aktuální pohledu). */
export function LayerPicker(p: {
  s: Session;
  value: string | null | undefined;
  testid: string;
  empty?: string;
  on: (id: string | null) => void;
}) {
  const layers = Object.values(p.s.model.display.layers).filter((l) => l.kind === 'annotation');
  const opts: PreviewOption<string | null>[] = [
    ...(p.empty ? [{ value: null, label: p.empty }] : []),
    ...layers.map((l) => ({
      value: l.id as string | null,
      label: l.name,
      preview: <Dot color={l.line?.color ?? null} />,
    })),
  ];
  return <PreviewSelect value={p.value} label="Hladina" testid={p.testid} options={opts} on={p.on} />;
}
