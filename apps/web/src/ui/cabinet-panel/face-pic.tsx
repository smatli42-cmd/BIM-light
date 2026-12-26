// Jedno čelo v obrázku panelu skříně (schválená maketa var. A, draw.js): plocha podle stylu čela (hladké,
// rámové s výplní, sklem nebo lamelami, celoskleněné), značka otevírání a úchytka. Kreslí se stejně ve skříni
// i na dlaždicích voleb, proto jen z rozměrů a stylu z jádra.
import type { CabinetHandleKind, DoorHinge, FrameFrontSpec, FrontStyleSpec } from '@bim-light/core';
import { L, R, type Px } from './draw.tsx';

/** Nejmenší čitelné rozměry v bodech obrázku (vlys, madlo, rozteč lamel). */
const MIN_RAIL = 3;
const MIN_SLAT = 3.2;
const MIN_BAR = 2.2;
const MIN_BAR_LEN = 11;
/** Menší čelo se kreslí bez vlysů. */
const MIN_FACE = 12;
const KNOB_R = 15;

/** Odlesk skla: tři krátké šikmé čáry. */
function Shine({ x, y, w, h, c }: Px & { c: string }) {
  const s = Math.min(w, h) * 0.42;
  const [a, b] = [x + w * 0.56, y + h * 0.2];
  return (
    <>
      {[0, 0.28, 0.56].map((q) => {
        const [x1, y1] = [a + s * q * 0.6, b + s * q * 0.15];
        return <L key={q} x1={x1} y1={y1} x2={x1 - s * 0.55} y2={y1 + s * 0.8} c={c} />;
      })}
    </>
  );
}

/** Vlysy, spoj a výplň rámového čela. */
function Frame({ r, f, k, c }: { r: Px; f: FrameFrontSpec; k: number; c: string }) {
  const a = Math.min(Math.max(f.stile * k, MIN_RAIL), r.w * 0.3);
  const b = Math.min(Math.max(f.rail * k, MIN_RAIL), r.h * 0.3);
  const i: Px = { x: r.x + a, y: r.y + b, w: r.w - 2 * a, h: r.h - 2 * b };
  const [x0, x1, y0, y1] = [r.x, r.x + r.w, r.y, r.y + r.h];
  const [u0, u1, v0, v1] = [i.x, i.x + i.w, i.y, i.y + i.h];
  const slats = f.infill.kind === 'slats' ? f.infill : null;
  const n = slats ? Math.max(2, Math.floor(i.w / Math.max(MIN_SLAT, (slats.width + slats.gap) * k))) : 0;
  return (
    <>
      <R {...i} c={f.infill.kind === 'glass' ? `${c} d-gl` : c} />
      {f.joint === 'miter' ? (
        <path
          class={c}
          d={`M${x0} ${y0}L${u0} ${v0}M${x1} ${y0}L${u1} ${v0}M${x0} ${y1}L${u0} ${v1}M${x1} ${y1}L${u1} ${v1}`}
        />
      ) : (
        <path class={c} d={`M${u0} ${y0}V${y1}M${u1} ${y0}V${y1}`} />
      )}
      {f.infill.kind === 'glass' && <Shine {...i} c={c} />}
      {Array.from({ length: Math.max(0, n - 1) }, (_, j) => {
        const x = u0 + (i.w * (j + 1)) / n;
        return <L key={j} x1={x} y1={v0} x2={x} y2={v1} c={c} />;
      })}
    </>
  );
}

/** Plocha čela; `on` = patří k vybrané přihrádce (modře). `k` = bodů na mm. */
export function Face(p: { r: Px; style: FrontStyleSpec; k: number; on?: boolean }) {
  const { r, style: st, k } = p;
  const on = p.on ? ' on' : '';
  const thin = `d-th${on}`;
  return (
    <>
      <R {...r} c={`d-fr${on}${st.kind === 'glass' ? ' d-gl' : ''}`} />
      {st.kind === 'glass' && <Shine {...r} c={thin} />}
      {st.kind === 'frame' && r.w > MIN_FACE && r.h > MIN_FACE && <Frame r={r} f={st} k={k} c={thin} />}
    </>
  );
}

/** Značka otevírání: čárkované šipky s vrcholem na straně úchytky. */
export function Swing({ r, hinge }: { r: Px; hinge: DoorHinge }) {
  if (hinge === 'top' || hinge === 'bottom') {
    const [from, to] = hinge === 'top' ? [r.y, r.y + r.h] : [r.y + r.h, r.y];
    return <path class="d-sw" d={`M${r.x} ${from}L${r.x + r.w / 2} ${to}L${r.x + r.w} ${from}`} />;
  }
  const [a, b] = hinge === 'right' ? [r.x + r.w, r.x] : [r.x, r.x + r.w];
  return <path class="d-sw" d={`M${a} ${r.y}L${b} ${r.y + r.h / 2}L${a} ${r.y + r.h}`} />;
}

/** Značka posunu křídla posuvných dveří: vodorovná šipka uprostřed výšky (jako v pohledu na výkrese). */
export function Slide({ r, dir }: { r: Px; dir: -1 | 0 | 1 }) {
  const y = r.y + r.h / 2;
  const [a, b] = [r.x + r.w * 0.35, r.x + r.w * 0.65];
  const head = (x: number, way: number) => `M${x - 5 * way} ${y - 3.5}L${x} ${y}L${x - 5 * way} ${y + 3.5}`;
  return (
    <path
      class="d-slide"
      d={`M${a} ${y}L${b} ${y}${dir >= 0 ? head(b, 1) : ''}${dir <= 0 ? head(a, -1) : ''}`}
    />
  );
}

const Knob = ({ x, y, k, c }: { x: number; y: number; k: number; c: string }) => (
  <circle cx={x} cy={y} r={Math.max(KNOB_R * k, 2)} class={c} />
);

/** Úchytka podle polohy z jádra; malou zvětší na čitelnou velikost kolem jejího středu. */
export function PlacedHandle({ kind, r, k }: { kind: CabinetHandleKind; r: Px; k: number }) {
  if (kind === 'knob') return <Knob x={r.x + r.w / 2} y={r.y + r.h / 2} k={k} c="d-hd" />;
  const upright = r.h > r.w;
  const w = Math.max(r.w, upright ? MIN_BAR : kind === 'edge' ? r.w : MIN_BAR_LEN);
  const h = Math.max(r.h, upright ? MIN_BAR_LEN : MIN_BAR);
  return <R x={r.x + (r.w - w) / 2} y={r.y + (r.h - h) / 2} w={w} h={h} c="d-hd" />;
}
