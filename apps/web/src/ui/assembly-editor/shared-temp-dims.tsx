// Dočasné kóty vybraného společného dílu v půdorysu editoru sestavy (připomínka uživatele k A5d, Rozhodl
// Code A5d-9): od konců dílu k nejbližší hraně kusu / líci stěny a u soklu zapuštění. Klik na číslo kóty
// ho otevře k přepsání, Enter posune díl (jeden příkaz assembly.updateSharedPart), Esc zruší. Hodnoty
// a posun počítá jádro (sharedTempDims, setSharedTempDim).
import { parseNumber, setSharedTempDim, type AxisBox, type Id, type SharedTempDim } from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { dimNum } from '../cabinet-panel/draw.tsx';
import type { Place } from '../cabinet-panel/elevation-pic.tsx';
import { selectOnOpen } from '../kit/select-on-open.ts';

/** Odstup kót od dílu v bodech plochy. */
const OFF = 26;

/** Poloha kóty na ploše: konce úsečky a místo čísla. Kóta konce leží hned za deskou, jejíž konec měří
 *  (připomínka 3; v čele nad dílem), zapuštění vpravo od dílu. */
function place(d: SharedTempDim, at: Place, box: AxisBox) {
  if (d.dir === 'x') {
    const y = at.y - (d.across ?? box.y1) * at.k - OFF;
    const [a, b] = [at.x + d.from * at.k, at.x + d.to * at.k];
    return { x1: a, y1: y, x2: b, y2: y, tx: (a + b) / 2, ty: y };
  }
  const x = at.x + (d.across ?? box.x1) * at.k + OFF;
  const [a, b] = [at.y - d.from * at.k, at.y - d.to * at.k];
  return { x1: x, y1: a, x2: x, y2: b, tx: x, ty: (a + b) / 2 };
}

export function TempDimLines({ dims, at, box }: { dims: readonly SharedTempDim[]; at: Place; box: AxisBox }) {
  return (
    <g data-testid="asm-tdims">
      {dims.map((d) => {
        const p = place(d, at, box);
        return <line key={d.key} x1={p.x1} y1={p.y1} x2={p.x2} y2={p.y2} class="d-tdim" />;
      })}
    </g>
  );
}

interface ValuesProps {
  readonly s: Session;
  readonly id: Id;
  readonly dims: readonly SharedTempDim[];
  readonly at: Place;
  readonly box: AxisBox;
  readonly scale: number;
  /** Je pod číslem kus? Shift / Ctrl pak vybírá ten a číslo se neotevře (pravidla-interakce: Výběr). */
  readonly pieceUnder?: (e: MouseEvent) => boolean;
}

/** Čísla kót jako tlačítka nad plochou; otevřené číslo je pole k přepsání. */
export function TempDimValues(p: ValuesProps) {
  const [edit, setEdit] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const write = (d: SharedTempDim, text: string) => {
    const v = parseNumber(text);
    const r = Number.isFinite(v) ? setSharedTempDim(p.s.model, p.id, d.key, v) : null;
    if (!r || r.error) return setErr(r?.error ?? 'Zadej číslo v mm.');
    setErr(null);
    setEdit(null);
    p.s.run('assembly.updateSharedPart', r.params);
  };
  return (
    <>
      {p.dims.map((d) => {
        const q = place(d, p.at, p.box);
        const style = { left: `${q.tx * p.scale}px`, top: `${q.ty * p.scale}px` };
        const skip = (e: MouseEvent) => (e.ctrlKey || e.shiftKey) && !!p.pieceUnder?.(e);
        const stop = (e: MouseEvent) => (edit === d.key || !skip(e)) && e.stopPropagation();
        return (
          <div key={d.key} class="asm-tdim" style={style} onPointerDown={stop} title={`od: ${d.ref}`}>
            {edit === d.key ? (
              <input
                class="asm-tdim-in"
                data-testid={`asm-tdim-in-${d.key}`}
                defaultValue={String(d.value)}
                ref={selectOnOpen}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === 'Enter') write(d, e.currentTarget.value);
                  if (e.key === 'Escape') setEdit(null);
                }}
                onBlur={() => setEdit(null)}
              />
            ) : (
              <button
                type="button"
                data-testid={`asm-tdim-${d.key}`}
                onClick={(e) => !skip(e) && setEdit(d.key)}
              >
                {dimNum(d.value)}
              </button>
            )}
          </div>
        );
      })}
      {err && edit && <div class="asm-tdim-err">{err}</div>}
    </>
  );
}
