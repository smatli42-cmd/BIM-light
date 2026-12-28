// Obrázek předmětu na dlaždici: jeho půdorysná značka ve výchozích mírách, zády nahoru (maketa navrh-zarizovaci-predmety).
import { flatten, fullParams, sourceOf, templateFor, type FlatShape, type Model } from '@bim-light/core';
import '../../styles/cabinet-menu-pics.css';

const [W, H, PAD] = [76, 60, 4];
type Drawn = {
  readonly width: number;
  readonly depth: number;
  readonly lines: readonly FlatShape[];
  readonly label: string | undefined;
};

const cache = new WeakMap<object, Drawn>();

/** Značka podle šablony; počítá se jednou (panel se překresluje při každé změně). */
function symbolOf(m: Model, template: string): Drawn | null {
  const source = sourceOf(m, template);
  if (!source) return null;
  const t = templateFor(m, source);
  const owner = 'custom' in source ? (m.itemTemplates[source.custom] ?? t) : t;
  const have = cache.get(owner);
  if (have) return have;
  const shape = t.build(fullParams(t, {}));
  const made = {
    width: shape.width,
    depth: shape.depth,
    lines: flatten(shape.plan.fine),
    label: t.appliance?.label,
  };
  cache.set(owner, made);
  return made;
}

export function SymbolPic({ m, template }: { m: Model; template: string }) {
  const s = symbolOf(m, template);
  const k = s ? Math.min((W - 2 * PAD) / Math.max(s.width, 1), (H - 2 * PAD) / Math.max(s.depth, 1)) : 1;
  const [left, top] = s ? [(W - s.width * k) / 2, (H - s.depth * k) / 2] : [0, 0];
  const at = (p: { x: number; y: number }) => `${(left + p.x * k).toFixed(1)} ${(top + p.y * k).toFixed(1)}`;
  return (
    <svg class="cm-pic plain fx-pic" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
      {s?.lines.map((l, i) =>
        l.kind === 'fill' ? null : (
          <path key={i} class={l.role} d={`M${l.points.map(at).join('L')}${l.closed ? 'Z' : ''}`} />
        ),
      )}
      {s?.label && (
        <text class="fx-mark" x={W / 2} y={H / 2}>
          {s.label}
        </text>
      )}
    </svg>
  );
}

/** Předstěna 1 500 × 200 shora podle makety: opláštění vpředu a sloupky rámu. */
export function FrontPic() {
  const k = (W - 2 * PAD) / 1500;
  const y = (H - 200 * k) / 2;
  const box = (x: number, top: number, w: number, d: number) => {
    const [l, t] = [W / 2 + x * k, y + top * k];
    return `M${l.toFixed(1)} ${t.toFixed(1)}h${(w * k).toFixed(1)}v${(d * k).toFixed(1)}h${(-w * k).toFixed(1)}Z`;
  };
  return (
    <svg class="cm-pic plain fx-pic" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
      <path class="outline fx-wall" d={box(-750, 0, 1500, 200)} />
      <path d={`M${PAD} ${(y + 160 * k).toFixed(1)}h${W - 2 * PAD}`} />
      {[-700, -350, -25, 300, 650].map((x) => (
        <path key={x} d={box(x, 25, 50, 110)} />
      ))}
    </svg>
  );
}
