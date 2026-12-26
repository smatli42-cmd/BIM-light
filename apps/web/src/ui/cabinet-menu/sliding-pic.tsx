// Obrázky k mírám posuvných dveří: svislý řez horní a dolní kolejnicí s kótami a pohled shora, který odlišuje
// překrytí (na šířku) od mezery mezi křídly (v hloubce). Vše z výpočtu jádra; pole svoji kótu při psaní zesílí.
import { roleThickness, slidingMount, slidingSection, type Cabinet, type SectionRect } from '@bim-light/core';
import { DimH, DimV, L, Pic, R, Txt } from '../cabinet-panel/draw.tsx';

const W = 264;
/** Okraj vlevo (kóty výšek kolejnic) a vpravo. */
const LEFT = 44;
const RIGHT = 8;
const mm = (v: number) => String(Math.round(v * 10) / 10).replace('.', ',');

interface View {
  readonly k: number;
  readonly z1: number;
  readonly z0: number;
  /** Horní okraj výřezu v obrázku. */
  readonly at: number;
}
const X = (k: number, y: number) => LEFT + y * k;
const Y = (v: View, z: number) => v.at + (v.z1 - z) * v.k;

/** Obdélník řezu oříznutý na výřez. */
function Cut({ v, r, c }: { v: View; r: SectionRect; c: string }) {
  const [z0, z1] = [Math.max(r.z0, v.z0), Math.min(r.z1, v.z1)];
  const x = X(v.k, r.y0);
  const right = Math.min(X(v.k, r.y1), W - RIGHT);
  return z1 > z0 && right > x ? <R x={x} y={Y(v, z1)} w={right - x} h={(z1 - z0) * v.k} c={c} /> : null;
}

const span = (rs: readonly SectionRect[]) => ({
  y0: Math.min(...rs.map((r) => r.y0)),
  y1: Math.max(...rs.map((r) => r.y1)),
  z0: Math.min(...rs.map((r) => r.z0)),
  z1: Math.max(...rs.map((r) => r.z1)),
});

/** Svislý řez dveřmi: nahoře odsazení, mezera a šířka horní kolejnice, dole šířka dolní, vlevo výšky. */
export function SlidingSectionPic({ c }: { c: Cabinet }) {
  const { corpus: p, sliding: sl } = c;
  if (!p || !sl) return null;
  const s = slidingSection(
    p,
    { carcass: roleThickness(c.roles, 'carcass'), door: roleThickness(c.roles, 'door') },
    sl,
  );
  const { m } = s;
  const [top, low] = [span(s.rails.top[0] ?? []), span(s.rails.bottom[0] ?? [])];
  const deep = Math.max(m.inner, m.plinthFace, ...s.rails.top.flat().map((r) => r.y1)) + 24;
  const k = Math.min(2, (W - LEFT - RIGHT) / deep);
  const zTop = Math.max(p.height, ...s.leaves.map((r) => r.z1)) + 4;
  const zLow = Math.min(p.plinth, low.z0, ...s.leaves.map((r) => r.z0)) - 6;
  const v: View = { k, z1: zTop, z0: Math.min(top.z0, p.height) - 22, at: 48 };
  const u: View = { k, z1: Math.max(low.z1, p.plinth + 18) + 22, z0: zLow, at: 48 + (zTop - v.z0) * k + 10 };
  const end = u.at + (u.z1 - u.z0) * k;
  const [front, rear] = [s.leaves[0] as SectionRect, s.leaves[1] as SectionRect];
  const last = s.leaves[s.leaves.length - 1] as SectionRect;
  const off = slidingMount(sl) === 'front' ? [last.y1, s.body] : [0, front.y0];
  return (
    <Pic w={W} h={end + 24} label="Řez posuvnými dveřmi: horní a dolní kolejnice s mírami">
      {[v, u].map((w, i) => (
        <>
          <Cut v={w} r={{ y0: s.body, y1: deep, z0: i ? p.plinth : 0, z1: p.height }} c="d-bok" />
          <L
            x1={X(k, s.body)}
            y1={Y(w, Math.min(w.z1, p.height))}
            x2={X(k, s.body)}
            y2={Y(w, w.z0)}
            c="d-th"
          />
          {s.boards.map((r) => (
            <Cut v={w} r={r} c="d-cut" />
          ))}
          {s.leaves.map((r) => (
            <Cut v={w} r={r} c="d-hl" />
          ))}
          {s.fills.map((r) => (
            <Cut v={w} r={r} c="d-fr" />
          ))}
          {[...s.rails.top, ...s.rails.bottom].flat().map((r) => (
            <Cut v={w} r={r} c="d-hd" />
          ))}
        </>
      ))}
      <Row k={k} at={8} dims={[[top.y0, top.y1, m.top.width, 'd-W']]} />
      <Row
        k={k}
        at={29}
        dims={[
          [front.y1, rear.y0, m.gap, 'd-S'],
          [off[0] as number, off[1] as number, m.setback, 'd-P'],
        ]}
      />
      <Row k={k} at={end + 6} dims={[[low.y0, low.y1, m.bottom.width, 'd-D']]} />
      <DimV a={Y(v, top.z1)} b={Y(v, top.z0)} at={LEFT - 10} text={mm(m.top.height)} c="d-H" />
      <DimV a={Y(u, low.z1)} b={Y(u, low.z0)} at={LEFT - 10} text={mm(m.bottom.height)} c="d-R" />
    </Pic>
  );
}

type Dim = readonly [number, number, number, string];
/** Vodorovné kóty v jedné řadě. */
const Row = ({ k, at, dims }: { k: number; at: number; dims: readonly Dim[] }) => (
  <>
    {dims.map(([a, b, value, c]) => (
      <DimH key={c} a={X(k, a)} b={X(k, b)} at={at} text={mm(value)} c={c} />
    ))}
  </>
);

/** Pohled shora na místo, kde se křídla potkají: překrytí na šířku a mezera v hloubce. */
export function OverlapPic({ overlap, gap }: { overlap: number; gap: number }) {
  const [a, b] = [98, 142];
  const [rear, front] = [6, 38];
  const thick = 13;
  const right = W - 4;
  return (
    <Pic w={W} h={76} label="Pohled shora: překrytí křídel na šířku a mezera mezi nimi v hloubce">
      <R x={4} y={rear} w={b - 4} h={thick} c="d-hl" />
      <R x={a} y={front} w={right - a} h={thick} c="d-hl" />
      <DimH a={a} b={b} at={front + thick + 8} from={rear + thick} text={`překrytí ${mm(overlap)}`} c="d-O" />
      <L x1={b} y1={rear + thick} x2={b + 24} y2={rear + thick} c="d-dimx" />
      <DimV a={rear + thick} b={front} at={b + 18} c="d-S" />
      <Txt x={b + 58} y={rear + thick + 13} c="d-S">
        {`mezera ${mm(gap)}`}
      </Txt>
    </Pic>
  );
}
