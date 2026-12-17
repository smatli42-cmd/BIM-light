// Malá schémata dlaždic panelu skříně R7 A (jako obrázky voleb v Archicadu): sokl, čelo přihrádky, pant,
// úchytka a styl čela. Čára a výplň z proměnných motivu přes třídy (styles/cabinet-panel.css).
import type { ComponentChildren } from 'preact';

const W = 56;
const H = 40;

function Pic({ children }: { children: ComponentChildren }) {
  return (
    <svg class="cp-tpic" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
      {children}
    </svg>
  );
}

/** Sokl zepředu a z boku: bez soklu, zapuštěný (ustoupí pod korpus), předsazený (v líci). */
export function PlinthPic({ kind }: { kind: 'none' | 'recessed' | 'flush' }) {
  const base = kind === 'none' ? 36 : 30;
  return (
    <Pic>
      <rect class="cp-body" x={12} y={4} width={32} height={base - 4} />
      {kind === 'recessed' && <rect class="cp-plinth" x={16} y={30} width={28} height={6} />}
      {kind === 'flush' && <rect class="cp-plinth" x={12} y={30} width={32} height={6} />}
      <path class="cp-ground" d="M4 36.5H52" />
    </Pic>
  );
}

/** Čelo přihrádky: otevřená (police), dvířka s pantem vlevo / vpravo, pár dvířek, zásuvky, výplň. */
export function FrontPic({ kind }: { kind: string }) {
  const [x0, x1, y0, y1] = [16, 40, 4, 36];
  const ym = 20;
  const marks: Record<string, string> = {
    none: `M${x0} 14H${x1}M${x0} 25H${x1}`,
    left: `M${x0} ${y0}L${x1} ${ym}L${x0} ${y1}`,
    right: `M${x1} ${y0}L${x0} ${ym}L${x1} ${y1}`,
    doors: `M28 ${y0}V${y1}M${x0} ${y0}L28 ${ym}L${x0} ${y1}M${x1} ${y0}L28 ${ym}L${x1} ${y1}`,
    drawers: `M${x0} 15H${x1}M${x0} 25H${x1}M25 9.5H31M25 20H31M25 30.5H31`,
    filler: '',
  };
  return (
    <Pic>
      <rect
        class={kind === 'filler' ? 'cp-plinth' : 'cp-body'}
        x={x0}
        y={y0}
        width={x1 - x0}
        height={y1 - y0}
      />
      <path class="cp-mark" d={marks[kind] ?? ''} />
    </Pic>
  );
}

/** Pant – řez rohem skříně: čelo přes celý bok, přes polovinu, mezi boky. */
export function OverlayPic({ kind }: { kind: 'full' | 'half' | 'inset' }) {
  const fx = kind === 'full' ? 10 : kind === 'half' ? 14 : 18;
  const fy = kind === 'inset' ? 10 : 6;
  return (
    <Pic>
      <rect class="cp-plinth" x={10} y={10} width={8} height={26} />
      <rect class="cp-body" x={fx} y={fy} width={44 - fx} height={4} />
    </Pic>
  );
}

/** Úchytka na dvířkách: bez, madlo, knoflík, lišta po horní hraně, tlačný otvírač. */
export function HandlePic({ kind }: { kind: string }) {
  const parts: Record<string, ComponentChildren> = {
    none: null,
    bar: <rect class="cp-fill" x={32} y={13} width={3} height={14} />,
    knob: <circle class="cp-fill" cx={34} cy={20} r={2.5} />,
    edge: <rect class="cp-fill" x={18} y={4} width={22} height={3} />,
    push: <path class="cp-mark" d="M34 17V23M31 20H37" />,
  };
  return (
    <Pic>
      <rect class="cp-body" x={18} y={4} width={22} height={32} />
      {parts[kind]}
    </Pic>
  );
}

/** Styl čela: hladké, rámové (vlysy a výplň), rámové se sklem, celoskleněné. */
export function StylePic({ kind }: { kind: 'solid' | 'frame' | 'glass' | 'frame-glass' }) {
  return (
    <Pic>
      <rect class={kind === 'glass' ? 'cp-glass' : 'cp-body'} x={18} y={4} width={22} height={32} />
      {kind.startsWith('frame') && (
        <rect class={kind === 'frame-glass' ? 'cp-glass' : 'cp-body'} x={22} y={8} width={14} height={24} />
      )}
    </Pic>
  );
}
