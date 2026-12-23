// Prostřední sloupec záložky Popisky: na kterém kusu se typ ukazuje, bílý papír s popiskou (jde odtáhnout),
// přepínač Zvětšeně / Na výkrese a věta, kde všude se změna projeví.
import type { LabelSample, LabelType, Vec2 } from '@bim-light/core';
import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { Icon } from '../icons/Icon.tsx';
import { Impact } from './Impact.tsx';
import { labelSvg, planSvg, previewFrame, PX_PER_MM, roomOf, toPaper, type Frame } from './scene.ts';
import { labelUi, previewOffset, setLabelUi, type PreviewMode } from './state.ts';
import {
  piecesFor,
  previewOn,
  SAMPLE_TEXT,
  sampleKey,
  sampleOn,
  TARGET_ICON,
  type PreviewOn,
  type PreviewPiece,
} from './subject.ts';
import { num, SHAPE_NAMES } from './texts.ts';

export function PieceSelect({ s, type, piece }: { s: Session; type: LabelType; piece: PreviewPiece | null }) {
  const { target } = type;
  const all = piecesFor(s.model, target);
  // Vybraný kus může být druhý stejný: v nabídce ho zastupuje první.
  const value = piece ? (all.find((f) => f.text === piece.text)?.id ?? '') : sampleKey(target);
  return (
    <div class="le-on">
      <label for="le-piece">Náhled na</label>
      <span class="le-on-field">
        <Icon name={piece?.icon ?? TARGET_ICON[target]} size={16} />
        <select
          id="le-piece"
          data-testid="label-preview-piece"
          value={value}
          onChange={(e) => setLabelUi(s, { pieceId: e.currentTarget.value, offset: null })}
        >
          {all.map((f) => (
            <option key={f.id} value={f.id}>
              {f.text}
            </option>
          ))}
          <option value={sampleKey(target)}>{SAMPLE_TEXT[target]}</option>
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

function caption(sample: LabelSample, type: LabelType, moved: boolean, on: PreviewOn): string {
  const { noun, opening, wall } = on;
  const shape = type.shape.kind === 'none' ? 'Text' : SHAPE_NAMES[type.shape.kind];
  if (wall) return `Stojí ${wall.tag.side === 'on' ? 'na stěně' : 'u líce'}, posunout nejde`;
  if (opening?.spot === 'door.label') return 'Stojí v ose dveří, posunout nejde';
  if (sample.layout.leader && opening) return `${shape} leží mimo ${noun}, proto má čáru`;
  if (sample.layout.leader) return `Popiska je celá mimo ${noun}, čára se nakreslila sama`;
  if (sample.layout.outside && type.leader.show === 'off') return `Popiska je mimo ${noun}, čára je vypnutá`;
  if (moved && type.leader.show === 'auto') return `Čára se objeví, až bude celá mimo ${noun}`;
  return 'Popisku jde v náhledu odtáhnout myší';
}

/** Vzdálenost bodu od řádku textu v px, i natočeného podél dveří. */
function rowDistance(f: Frame, t: LabelSample['layout']['texts'][number], p: Vec2): number {
  const at = toPaper(f, t.at);
  const angle = t.angle ?? 0;
  return Math.abs((p.x - at.x) * Math.sin(angle) + (p.y - at.y) * Math.cos(angle));
}

/** Řádek typu pod bodem (px náhledu); null = mimo texty. */
function rowAt(sample: LabelSample, f: Frame, p: Vec2): number | null {
  const near = sample.layout.texts
    .map((t) => ({ row: t.row, d: rowDistance(f, t, p), h: t.height * f.z }))
    .sort((a, b) => a.d - b.d)[0];
  return near && near.d <= near.h ? near.row : null;
}

/** Úchop přes popisku: tah ji posune (jen v náhledu), klik na řádek ho vybere vpravo. */
function Handle(p: {
  sample: LabelSample;
  frame: Frame;
  at: Vec2;
  /** Popiska v ose dveří a u stěny: jde jen kliknout na řádek. */
  fixed: boolean;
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
      class={`le-handle${p.fixed ? ' fixed' : ''}`}
      data-testid="label-preview-handle"
      style={{ left: `${x0}px`, top: `${y0}px`, width: `${x1 - x0}px`, height: `${y1 - y0}px` }}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        from.current = { x: e.clientX, y: e.clientY, at: p.at, moved: false };
      }}
      onPointerMove={(e) => {
        const f = from.current;
        if (!f || p.fixed) return;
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

/** „venku“ a „uvnitř“ u líců stěny vedle okna (maketa 8). */
function Sides({ on, frame }: { on: PreviewOn; frame: Frame }) {
  // První a poslední roh otvoru leží proti sobě přes tloušťku stěny, první na vnějším líci.
  const [a, , , c] = on.subject.piece.outline.map((p) => toPaper(frame, p));
  if (on.opening?.spot !== 'window.tag' || !a || !c) return null;
  const flat = Math.abs(a.y - c.y) >= Math.abs(a.x - c.x);
  const sides = [
    ['venku', a, c],
    ['uvnitř', c, a],
  ] as const;
  return (
    <>
      {sides.map(([text, own, other]) => {
        const before = flat ? own.y < other.y : own.x < other.x;
        const [x, y] = [before ? '-100%' : '0', before ? '-100%' : '0'];
        const style = flat
          ? { left: '1rem', top: `${own.y}px`, transform: `translateY(${y})` }
          : { top: '1rem', left: `${own.x}px`, transform: `translateX(${x})` };
        return (
          <span key={text} class="le-side" style={style}>
            {text}
          </span>
        );
      })}
    </>
  );
}

/** Papír s popiskou; `mode` = přiblížení (bez něj podle přepínače pod papírem). */
export function Paper(p: { s: Session; type: LabelType; on: PreviewOn; mode?: PreviewMode }) {
  const { s, type, on } = p;
  const { ref, size } = usePaper();
  const [drag, setDrag] = useState<Vec2 | null>(null);
  const m = s.model;
  const mode = p.mode ?? labelUi(s).mode;
  const { piece, scale, subject, opening, wall } = on;
  const kept = previewOffset(s, type);
  const id = piece?.id ?? null;
  const at = drag ?? kept;
  // Okolí kusu; vzorové okno má vlastní malý projekt, ten se drží podle projektu a kusu.
  const around = useMemo(() => on.at, [m, on.view, id, type.target]);
  const ready = around && size.width > 0 && size.height > 0;
  const label = sampleOn(m, on, type, at);
  // Výřez drží během tahu na místě: počítá se z polohy před tahem.
  const frame = previewFrame(subject, sampleOn(m, on, type, kept)?.layout.areas.flat() ?? [], size, {
    mode,
    scale,
    room: roomOf(m, piece?.roomId),
    whole: !!opening || !!wall,
  });
  const box = Object.values(frame.box).flatMap((p) => [p.x, p.y]);
  const openingId = opening?.subject.openingId ?? null;
  const tagId = wall?.tag.id ?? null;
  const plan = useMemo(
    () => (ready ? planSvg({ ...around, mode, elementId: id, openingId, tagId }, frame) : ''),
    [around, mode, id, openingId, tagId, ...box],
  );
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
          <Sides on={on} frame={frame} />
          <Handle
            sample={label}
            frame={frame}
            at={kept}
            fixed={!!wall || opening?.spot === 'door.label'}
            drag={setDrag}
            drop={(p) => (setDrag(null), setLabelUi(s, { offset: { typeId: type.id, at: p } }))}
            pick={(index) => setLabelUi(s, { row: { typeId: type.id, index } })}
          />
          <span class="le-cap">
            {mode === 'real' ? 'skutečná velikost na papíře' : `zvětšeno ${num(frame.z / PX_PER_MM)}×`}
          </span>
          <span class="le-cap right" data-testid="label-preview-note">
            {caption(label, type, Math.hypot(at.x, at.y) > 0.5, on)}
          </span>
        </>
      )}
    </div>
  );
}

export function LabelPreview({ s, type }: { s: Session; type: LabelType }) {
  const on = previewOn(s, type);
  const { mode } = labelUi(s);
  return (
    <div class="le-preview">
      <PieceSelect s={s} type={type} piece={on.piece} />
      <Paper key={type.id} s={s} type={type} on={on} />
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
            Na výkrese 1 : {on.scale}
          </button>
        </span>
      </div>
      <Impact s={s} type={type} />
    </div>
  );
}
