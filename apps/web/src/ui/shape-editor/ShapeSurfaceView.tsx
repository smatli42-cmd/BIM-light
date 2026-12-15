// Okno plochy malých 2D tvarů (navrh-atyp-nabytek-2 3.2, Rozhodl Code 5): lišta nástrojů dokumentu (Výběr,
// kreslení, Kóta, Bod vložení), plátno, tracker u kurzoru (délka a úhel, bez x / y – standard 2.4), pole pro
// nové číslo kóty a nápověda kroku. Sdílí ho editor profilu a editor značky předmětu.
import type { Vec2 } from '@bim-light/core';
import { useEffect, useRef, useState } from 'preact/hooks';
import { attachShapeCanvas } from '../../interaction/shape-surface/canvas.ts';
import { ShapeSurface } from '../../interaction/shape-surface/surface.ts';
import type { ShapeDoc, ShapeTool } from '../../interaction/shape-surface/types.ts';
import type { TrackerField } from '../../interaction/types.ts';
import type { Session } from '../../session/session.ts';
import { Icon } from '../icons/Icon.tsx';
import type { IconName } from '../icons/paths.ts';

const TOOLS: Readonly<Record<ShapeTool, readonly [IconName, string]>> = {
  select: ['select', 'Výběr (Esc) – klik vybere tvar nebo kótu, tah bodu ho posune'],
  polyline: ['draft-polyline', 'Řetězová čára – klik do prvního bodu uzavře, M přepne oblouk'],
  line: ['draft-line', 'Čára'],
  rect: ['rect', 'Obdélník'],
  circle: ['circle-center', 'Kružnice'],
  arc: ['draft-arc', 'Oblouk'],
  hatch: ['hatch', 'Výplň'],
  text: ['draft-text', 'Text'],
  label: ['draft-label', 'Popiska'],
  dim: ['dimension', 'Kóta – bod, bod, umístění; číslo kóty přepíše rozměr'],
  origin: ['tile-origin', 'Bod vložení (osa tažení)'],
};

type Edit = { at: Vec2; dimId: string; value: number } | null;

function DimInput(p: { f: ShapeSurface; edit: Edit; close: () => void; testid: string }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, [p.edit]);
  const ed = p.edit;
  if (!ed) return null;
  const commit = (text: string) => {
    const v = Number(text.replace(',', '.').trim());
    p.close();
    if (Number.isFinite(v) && v > 0) p.f.doc().setDim?.(ed.dimId, v);
  };
  return (
    <input
      ref={ref}
      class="value-edit"
      data-testid={`${p.testid}-dim-input`}
      style={{ left: `${ed.at.x - 30}px`, top: `${ed.at.y - 12}px`, position: 'absolute', width: '70px' }}
      value={String(Math.round(ed.value * 10) / 10)}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Enter') commit((e.target as HTMLInputElement).value);
        if (e.key === 'Escape') p.close();
      }}
      onBlur={p.close}
    />
  );
}

function Tracker({ fields, at, testid }: { fields: TrackerField[]; at: Vec2; testid: string }) {
  return (
    <div
      class="tracker"
      data-testid={`${testid}-tracker`}
      style={{ left: `${at.x + 28}px`, top: `${at.y + 24}px` }}
    >
      {fields.map((x) => (
        <div key={x.label} class={x.active ? 'field on' : 'field'}>
          <span>{x.label}</span> <b>{x.value}</b>
        </div>
      ))}
    </div>
  );
}

/** Plocha navázaná na plátno; `doc` čte vždy aktuální dokument. */
function useSurface(s: Session, doc: () => ShapeDoc, setEdit: (e: Edit) => void) {
  const ref = useRef<HTMLCanvasElement>(null);
  const docRef = useRef(doc);
  docRef.current = doc;
  const [f, setF] = useState<ShapeSurface | null>(null);
  const [track, setTrack] = useState<{ fields: TrackerField[]; at: Vec2 } | null>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return undefined;
    const surface = new ShapeSurface(s, () => docRef.current());
    surface.onDimEdit = (at, dimId, value) => setEdit({ at, dimId, value });
    surface.onPaint = () => {
      const fields = surface.tracker();
      setTrack(fields && surface.cursor ? { fields, at: surface.cursor.screen } : null);
    };
    setF(surface);
    const off = attachShapeCanvas(canvas, s, surface);
    canvas.focus();
    return off;
  }, [s]);
  return { ref, f, track };
}

export function ShapeSurfaceView(p: { s: Session; doc: () => ShapeDoc; testid: string }) {
  const [edit, setEdit] = useState<Edit>(null);
  const { ref, f, track } = useSurface(p.s, p.doc, setEdit);
  const tools = p.doc().tools;
  return (
    <div class="shape-surface" data-testid={p.testid}>
      <div class="elev-tools" data-testid={`${p.testid}-tools`}>
        {tools.map((t) => (
          <button
            key={t}
            class={f?.tool === t ? 'on' : ''}
            aria-pressed={f?.tool === t}
            data-testid={`${p.testid}-tool-${t}`}
            title={TOOLS[t][1]}
            onClick={() => (f?.setTool(t), ref.current?.focus())}
          >
            <Icon name={TOOLS[t][0]} size={20} />
          </button>
        ))}
      </div>
      <div class="shape-surface-main">
        <canvas ref={ref} tabIndex={0} class="shape-surface-canvas" data-testid={`${p.testid}-canvas`} />
        {track && <Tracker fields={track.fields} at={track.at} testid={p.testid} />}
        {f && <DimInput f={f} edit={edit} close={() => setEdit(null)} testid={p.testid} />}
        <div class="muted shape-surface-hint" data-testid={`${p.testid}-hint`}>
          {f?.hint() ?? ''}
        </div>
      </div>
    </div>
  );
}
