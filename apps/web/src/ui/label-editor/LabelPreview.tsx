// Prostřední sloupec záložky Popisky: na kterém kusu se typ ukazuje, bílý papír s popiskou (jde odtáhnout),
// přepínač Zvětšeně / Na výkrese a věta, kde všude se změna projeví.
import {
  allFurnitureFacts,
  ownerScale,
  sampleLabel,
  type FurnitureFacts,
  type LabelSample,
  type LabelType,
  type Model,
  type Vec2,
} from '@bim-light/core';
import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { Icon } from '../icons/Icon.tsx';
import { Impact } from './Impact.tsx';
import {
  labelSvg,
  planSvg,
  previewFrame,
  PX_PER_MM,
  roomOf,
  subjectOf,
  toPaper,
  type Frame,
} from './scene.ts';
import { labelUi, previewOffset, setLabelUi } from './state.ts';
import { num } from './texts.ts';

const r = Math.round;
const pieceText = (f: FurnitureFacts) => `${f.mark} ${f.name} · ${r(f.width)} × ${r(f.depth)}`;

/** Kusy do výběru: stejné skříně (stejné označení i rozměry) jen jednou. */
function pieces(m: Model): FurnitureFacts[] {
  const seen = new Map<string, FurnitureFacts>();
  for (const f of allFurnitureFacts(m)) if (!seen.has(pieceText(f))) seen.set(pieceText(f), f);
  return [...seen.values()].sort((a, b) => a.mark.localeCompare(b.mark, 'cs', { numeric: true }));
}

/** Kus v náhledu: vybraný, jinak první podle označení; null = vzorový. */
export function previewPiece(s: Session): FurnitureFacts | null {
  const { pieceId } = labelUi(s);
  if (pieceId === 'sample') return null;
  return allFurnitureFacts(s.model).find((f) => f.id === pieceId) ?? pieces(s.model)[0] ?? null;
}

const viewOf = (m: Model, f: FurnitureFacts | null) => {
  const all = Object.values(m.views);
  return all.find((v) => v.storeyId === f?.storeyId) ?? all[0];
};

/** Měřítko výkresu, na kterém se typ ukazuje. */
export const previewScale = (s: Session): number => {
  const v = viewOf(s.model, previewPiece(s));
  return v ? ownerScale(s.model, { kind: 'storey', storeyId: v.storeyId }) : 50;
};

/** Pero obrysu, které dá styl výkresu (nabídka „podle stylu – pero 2“). */
export function stylePen(s: Session, type: LabelType): number {
  const view = viewOf(s.model, previewPiece(s));
  const subject = subjectOf(s.model, null);
  return view ? sampleLabel(s.model, view, { type: { ...type, pen: null }, subject, scale: 1 }).pen : 2;
}

function PieceSelect({ s, piece }: { s: Session; piece: FurnitureFacts | null }) {
  const all = pieces(s.model);
  // Vybraný kus může být druhý stejný: v nabídce ho zastupuje první.
  const value = piece ? (all.find((f) => pieceText(f) === pieceText(piece))?.id ?? '') : 'sample';
  return (
    <div class="le-on">
      <label for="le-piece">Náhled na</label>
      <span class="le-on-field">
        <Icon name={piece?.kind === 'item' ? 'item' : 'cabinet'} size={16} />
        <select
          id="le-piece"
          data-testid="label-preview-piece"
          value={value}
          onChange={(e) => setLabelUi(s, { pieceId: e.currentTarget.value, offset: null })}
        >
          {all.map((f) => (
            <option key={f.id} value={f.id}>
              {pieceText(f)}
            </option>
          ))}
          <option value="sample">Vzorová skříň · 1800 × 600</option>
        </select>
      </span>
    </div>
  );
}

/** Rozměry papíru v px (mění se s oknem a velikostí rozhraní). */
function usePaper() {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => setSize({ width: el.clientWidth, height: el.clientHeight });
    read();
    const watch = new ResizeObserver(read);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return { ref, size };
}

function caption(sample: LabelSample, type: LabelType, moved: boolean, noun: string): string {
  if (sample.layout.leader) return `Popiska je celá mimo ${noun}, čára se nakreslila sama`;
  if (sample.layout.outside && type.leader.show === 'off') return `Popiska je mimo ${noun}, čára je vypnutá`;
  if (moved && type.leader.show === 'auto') return `Čára se objeví, až bude celá mimo ${noun}`;
  return 'Popisku jde v náhledu odtáhnout myší';
}

/** Řádek typu pod bodem (px náhledu); null = mimo texty. */
function rowAt(sample: LabelSample, f: Frame, p: Vec2): number | null {
  const near = sample.layout.texts
    .map((t) => ({ row: t.row, d: Math.abs(toPaper(f, t.at).y - p.y), h: t.height * f.z }))
    .sort((a, b) => a.d - b.d)[0];
  return near && near.d <= near.h ? near.row : null;
}

/** Úchop přes popisku: tah ji posune (jen v náhledu), klik na řádek ho vybere vpravo. */
function Handle(p: {
  sample: LabelSample;
  frame: Frame;
  at: Vec2;
  drag: (at: Vec2 | null) => void;
  drop: (at: Vec2) => void;
  pick: (row: number) => void;
}) {
  const from = useRef<{ x: number; y: number; at: Vec2; moved: boolean } | null>(null);
  const pts = p.sample.layout.areas.flat().map((q) => toPaper(p.frame, q));
  const [x0, y0] = [Math.min(...pts.map((q) => q.x)), Math.min(...pts.map((q) => q.y))];
  const [x1, y1] = [Math.max(...pts.map((q) => q.x)), Math.max(...pts.map((q) => q.y))];
  const now = (e: PointerEvent, f: { x: number; y: number; at: Vec2 }): Vec2 => ({
    x: f.at.x + (e.clientX - f.x) / p.frame.z,
    y: f.at.y - (e.clientY - f.y) / p.frame.z,
  });
  return (
    <div
      class="le-handle"
      data-testid="label-preview-handle"
      style={{ left: `${x0}px`, top: `${y0}px`, width: `${x1 - x0}px`, height: `${y1 - y0}px` }}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        from.current = { x: e.clientX, y: e.clientY, at: p.at, moved: false };
      }}
      onPointerMove={(e) => {
        const f = from.current;
        if (!f) return;
        f.moved ||= Math.hypot(e.clientX - f.x, e.clientY - f.y) > 3;
        if (f.moved) p.drag(now(e, f));
      }}
      onPointerUp={(e) => {
        const f = from.current;
        from.current = null;
        if (!f) return;
        if (f.moved) return p.drop(now(e, f));
        const paper = e.currentTarget.parentElement?.getBoundingClientRect();
        const row = paper && rowAt(p.sample, p.frame, { x: e.clientX - paper.x, y: e.clientY - paper.y });
        if (typeof row === 'number') p.pick(row);
      }}
      onPointerCancel={() => ((from.current = null), p.drag(null))}
    />
  );
}

function Paper({ s, type, piece }: { s: Session; type: LabelType; piece: FurnitureFacts | null }) {
  const { ref, size } = usePaper();
  const [drag, setDrag] = useState<Vec2 | null>(null);
  const m = s.model;
  const { mode } = labelUi(s);
  const view = viewOf(m, piece);
  const scale = previewScale(s);
  const kept = previewOffset(s, type);
  const id = piece?.id ?? null;
  const at = drag ?? kept;
  const ready = view && size.width > 0 && size.height > 0;
  const subject = subjectOf(m, id);
  const sample = (p: Vec2) =>
    view && sampleLabel(m, view, { type, subject, offset: { x: p.x * scale, y: p.y * scale }, scale });
  const label = sample(at);
  // Výřez drží během tahu na místě: počítá se z polohy před tahem.
  const frame = previewFrame(subject, sample(kept)?.layout.areas.flat() ?? [], size, {
    mode,
    scale,
    room: roomOf(m, piece?.roomId),
  });
  const box = Object.values(frame.box).flatMap((p) => [p.x, p.y]);
  const plan = useMemo(() => (ready ? planSvg(m, view, mode, id, frame) : ''), [m, view, mode, id, ...box]);
  const noun = piece?.kind === 'item' ? 'předmět' : 'skříň';
  return (
    <div class="le-paper" ref={ref} data-testid="label-preview">
      {ready && label && (
        <>
          <div class={`le-plan ${mode}`} dangerouslySetInnerHTML={{ __html: plan }} />
          <div
            class="le-label"
            data-testid="label-preview-label"
            data-rows={label.lines.map((l) => l.text).join(' / ')}
            data-leader={!!label.layout.leader}
            dangerouslySetInnerHTML={{ __html: labelSvg(m, scale, label.primitives, frame) }}
          />
          <Handle
            sample={label}
            frame={frame}
            at={kept}
            drag={setDrag}
            drop={(p) => (setDrag(null), setLabelUi(s, { offset: { typeId: type.id, at: p } }))}
            pick={(index) => setLabelUi(s, { row: { typeId: type.id, index } })}
          />
          <span class="le-cap">
            {mode === 'real' ? 'skutečná velikost na papíře' : `zvětšeno ${num(frame.z / PX_PER_MM)}×`}
          </span>
          <span class="le-cap right" data-testid="label-preview-note">
            {caption(label, type, Math.hypot(at.x, at.y) > 0.5, noun)}
          </span>
        </>
      )}
    </div>
  );
}

export function LabelPreview({ s, type }: { s: Session; type: LabelType }) {
  const piece = previewPiece(s);
  const { mode } = labelUi(s);
  return (
    <div class="le-preview">
      <PieceSelect s={s} piece={piece} />
      <Paper key={type.id} s={s} type={type} piece={piece} />
      <div class="le-mode">
        <span class="seg">
          <button
            type="button"
            aria-pressed={mode === 'zoom'}
            data-testid="label-preview-zoom"
            onClick={() => setLabelUi(s, { mode: 'zoom' })}
          >
            Zvětšeně
          </button>
          <button
            type="button"
            aria-pressed={mode === 'real'}
            data-testid="label-preview-real"
            onClick={() => setLabelUi(s, { mode: 'real' })}
          >
            Na výkrese 1 : {previewScale(s)}
          </button>
        </span>
      </div>
      <Impact s={s} type={type} />
    </div>
  );
}
