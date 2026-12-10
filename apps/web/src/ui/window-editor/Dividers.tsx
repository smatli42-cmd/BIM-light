// Tažení sloupku / štulpu / příčky v pohledu editoru okna (nesymetrické okno, připomínka uživatele
// 2026-12-10): hranice dílů jde chytit i u štulpu bez sloupku; při tažení ukáže polohu a velikost dílu, po
// puštění nastaví velikosti dílů příkazem windowType.setSplit (poslední díl = zbytek, jádro dividerSizes).
import { dividerSizes, nodeAt, type Elevation, type WindowType } from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';

/** Nejmenší díl při tažení (mm) – křídlo se ještě vejde. */
const MIN_PART = 150;

type Split = Elevation['splits'][number];

/** Poloha bodu myši v souřadnicích SVG (y dolů = -z). */
function svgPoint(e: PointerEvent): DOMPoint | null {
  const el = e.currentTarget as SVGGraphicsElement;
  const m = el.ownerSVGElement?.getScreenCTM();
  return m ? new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()) : null;
}

interface HandleProps {
  s: Session;
  t: WindowType;
  sp: Split;
  i: number;
  fx: (x: number) => number;
}

/** Jedna hranice dílů (mezi dílem i a i + 1). */
function Handle({ s, t, sp, i, fx }: HandleProps) {
  const [at, setAt] = useState<number | null>(null);
  const cols = sp.dir === 'cols';
  const len = cols ? sp.rect.x1 - sp.rect.x0 : sp.rect.z1 - sp.rect.z0;
  const b0 = sp.bounds[i] ?? 0;
  const pos = at ?? sp.bounds[i + 1] ?? 0;
  // Velikosti dílů pro bod myši (hranice od začátku dělení: sloupce zleva, řady shora).
  const sizesAt = (e: PointerEvent) => {
    const p = svgPoint(e);
    const node = nodeAt(t.grid, sp.path);
    if (!p || node.kind !== 'split') return null;
    return dividerSizes(node.sizes, len, i, cols ? fx(p.x) - sp.rect.x0 : sp.rect.z1 + p.y, MIN_PART);
  };
  const x = fx(sp.rect.x0 + pos);
  const z = sp.rect.z1 - pos;
  const line = cols
    ? { x1: x, x2: x, y1: -sp.rect.z0, y2: -sp.rect.z1 }
    : { x1: fx(sp.rect.x0), x2: fx(sp.rect.x1), y1: -z, y2: -z };
  const key = `${sp.path.join('.') || 'root'}-${i}`;
  return (
    <g>
      {at !== null && <line class="we-divider-ghost" {...line} />}
      {at !== null && (
        <text class="we-divider-size" x={line.x1} y={line.y2 - 60}>
          {Math.round(pos - b0)}
        </text>
      )}
      <line
        class={`we-divider ${cols ? 'cols' : 'rows'}`}
        data-testid={`window-divider-${key}`}
        {...line}
        onPointerDown={(e) => {
          (e.currentTarget as Element).setPointerCapture(e.pointerId);
          setAt(pos);
          e.stopPropagation();
        }}
        onPointerMove={(e) => {
          const sizes = at !== null && sizesAt(e);
          if (sizes) setAt(b0 + (sizes[i] ?? 0));
        }}
        onPointerUp={(e) => {
          const sizes = at !== null && sizesAt(e);
          setAt(null);
          if (sizes) s.run('windowType.setSplit', { typeId: t.id, path: sp.path, sizes });
        }}
      />
    </g>
  );
}

/** Úchopy všech hranic dílů mřížky (sloupek, štulp, příčka). */
export function Dividers({ s, t, splits, fx }: Omit<HandleProps, 'sp' | 'i'> & { splits: readonly Split[] }) {
  return (
    <g>
      {splits.flatMap((sp) =>
        sp.bounds
          .slice(1, -1)
          .map((_, i) => <Handle key={`${sp.path.join('.')}-${i}`} s={s} t={t} sp={sp} i={i} fx={fx} />),
      )}
    </g>
  );
}
