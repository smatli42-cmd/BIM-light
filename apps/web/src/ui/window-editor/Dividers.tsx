// Tažení sloupku / štulpu / příčky v pohledu editoru okna (nesymetrické okno, připomínka uživatele
// 2026-12-10): hranice dílů jde chytit i u štulpu bez sloupku; při tažení ukáže polohu a velikost dílu, po
// puštění nastaví velikosti dílů příkazem windowType.setSplit (poslední díl = zbytek, jádro dividerSizes).
import { dividerSizes, nodeAt, type Elevation, type WindowType } from '@bim-light/core';
import { useRef, useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';

/** Nejmenší díl při tažení (mm) – křídlo se ještě vejde. */
const MIN_PART = 150;
/** Pohyb myši (px), od kterého je stisk tažením; menší = klik, model se nemění (kontrola rozdílu). */
const DRAG_PX = 4;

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

type Sizes = (number | null)[] | null;

/**
 * Tažení úchopu: stisk v ref (puštění ho vidí i bez překreslení), tah až od DRAG_PX, po puštění `done`
 * s velikostmi dílů; zrušení (Esc, ztráta zachycení) jen schová náhled.
 */
function useDrag(
  sizesAt: (e: PointerEvent) => Sizes,
  preview: (sizes: Sizes) => void,
  done: (sizes: Sizes) => void,
) {
  const press = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const cancel = () => {
    press.current = null;
    preview(null);
  };
  return {
    onPointerDown: (e: PointerEvent) => {
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
      press.current = { x: e.clientX, y: e.clientY, moved: false };
      e.stopPropagation();
    },
    onPointerMove: (e: PointerEvent) => {
      const p = press.current;
      if (!p) return;
      p.moved ||= Math.hypot(e.clientX - p.x, e.clientY - p.y) >= DRAG_PX;
      if (p.moved) preview(sizesAt(e));
    },
    onPointerUp: (e: PointerEvent) => {
      const sizes = press.current?.moved ? sizesAt(e) : null;
      cancel();
      if (sizes) done(sizes);
    },
    onPointerCancel: cancel,
    onLostPointerCapture: cancel,
  };
}

/** Jedna hranice dílů (mezi dílem i a i + 1). */
function Handle({ s, t, sp, i, fx }: HandleProps) {
  const [at, setAt] = useState<number | null>(null);
  const cols = sp.dir === 'cols';
  const len = cols ? sp.rect.x1 - sp.rect.x0 : sp.rect.z1 - sp.rect.z0;
  const b0 = sp.bounds[i] ?? 0;
  const pos = at ?? sp.bounds[i + 1] ?? 0;
  // Velikosti dílů pro bod myši (hranice od začátku dělení: sloupce zleva, řady shora).
  const drag = useDrag(
    (e) => {
      const p = svgPoint(e);
      const node = nodeAt(t.grid, sp.path);
      if (!p || node.kind !== 'split') return null;
      return dividerSizes(node.sizes, len, i, cols ? fx(p.x) - sp.rect.x0 : sp.rect.z1 + p.y, MIN_PART);
    },
    (sizes) => setAt(sizes ? b0 + (sizes[i] ?? 0) : null),
    (sizes) => s.run('windowType.setSplit', { typeId: t.id, path: sp.path, sizes }),
  );
  const x = fx(sp.rect.x0 + pos);
  const z = sp.rect.z1 - pos;
  const line = cols
    ? { x1: x, x2: x, y1: -sp.rect.z0, y2: -sp.rect.z1 }
    : { x1: fx(sp.rect.x0), x2: fx(sp.rect.x1), y1: -z, y2: -z };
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
        data-testid={`window-divider-${sp.path.join('.') || 'root'}-${i}`}
        {...line}
        {...drag}
      />
    </g>
  );
}

/** Úchopy všech hranic dílů mřížky (sloupek, štulp, příčka). */
export function Dividers({ s, t, splits, fx }: Omit<HandleProps, 'sp' | 'i'> & { splits: readonly Split[] }) {
  // Jen u nástroje Výběr – Sloupek / Štulp / Příčka klikají do pole i vedle hranice (kontrola rozdílu).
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
