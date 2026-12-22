// Sekce Tvar a velikost (maketa P4, P5): pět obrázkových tvarů, velikost v mm na papíře a co to dělá na výkrese,
// dlouhý text v kolečku a dělicí čára mezi řádky.
import {
  isClosedShape,
  LABEL_LIMITS,
  LABEL_SHAPES,
  labelTextHeight,
  type LabelShapeKind,
  type LabelType,
} from '@bim-light/core';
import { Field, Seg, Stepper } from './parts.tsx';
import { num, SHAPE_NAMES, sizeNum } from './texts.ts';

/** Obrázek tvaru 44 × 26 s nápisem A1. */
function ShapeIcon({ kind }: { kind: LabelShapeKind }) {
  const mid = kind === 'shelf' ? 12 : 16.5;
  return (
    <svg viewBox="0 0 44 26" aria-hidden="true">
      {kind === 'circle' && <circle cx={22} cy={13} r={11} />}
      {kind === 'ellipse' && <ellipse cx={22} cy={13} rx={18} ry={10} />}
      {kind === 'rect' && <rect x={6} y={3} width={32} height={20} />}
      {kind === 'shelf' && <path d="M5 23l7-7h26" />}
      <text x={kind === 'shelf' ? 25 : 22} y={mid} font-size={10}>
        A1
      </text>
    </svg>
  );
}

/** Kolik řádků může oddělit čára: v tvaru, u textu na čáře všechny. */
const dividable = (t: LabelType) =>
  isClosedShape(t.shape.kind) ? t.rows.filter((r) => !r.place).length : t.rows.length;

function Divider({ type, upd }: { type: LabelType; upd: (p: Record<string, unknown>) => void }) {
  const shelf = type.shape.kind === 'shelf';
  const count = dividable(type) - 1;
  if (count < 1) return null;
  return (
    <Field label="Dělicí čára">
      <select
        data-testid="label-line-after"
        value={type.lineAfter ?? (shelf ? 1 : '')}
        onChange={(e) => upd({ lineAfter: Number(e.currentTarget.value) || null })}
      >
        {!shelf && <option value="">žádná</option>}
        {Array.from({ length: count }, (_, i) => (
          <option key={i} value={i + 1}>
            za {i + 1}. řádkem
          </option>
        ))}
      </select>
    </Field>
  );
}

export function ShapeSection(p: {
  type: LabelType;
  scale: number;
  upd: (patch: Record<string, unknown>) => void;
}) {
  const { type, upd } = p;
  const closed = isClosedShape(type.shape.kind);
  return (
    <>
      <div class="le-shapes" role="group" aria-label="Tvar popisky">
        {LABEL_SHAPES.map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={k === type.shape.kind}
            data-testid={`label-shape-${k}`}
            onClick={() => k !== type.shape.kind && upd({ shape: k })}
          >
            <ShapeIcon kind={k} />
            <span>{SHAPE_NAMES[k]}</span>
          </button>
        ))}
      </div>
      {closed ? (
        <Field label="Velikost na výkrese">
          <span class="le-inline">
            <Stepper
              value={type.size.mm}
              {...LABEL_LIMITS.size}
              label="Velikost na výkrese"
              testid="label-size"
              show={sizeNum}
              on={(size) => upd({ size })}
            />
            <span>mm</span>
            <span class="le-hint" data-testid="label-size-real">
              = {Math.round(type.size.mm * p.scale)} mm při 1 : {p.scale}
            </span>
          </span>
        </Field>
      ) : (
        <Field label="Výška písma">
          <span class="le-inline">
            <Stepper
              value={labelTextHeight(type)}
              {...LABEL_LIMITS.text}
              label="Výška písma"
              testid="label-shape-text"
              on={(textHeight) => upd({ textHeight })}
            />
            <span>mm</span>
            <span class="le-hint">
              = {num(labelTextHeight(type) * p.scale)} mm při 1 : {p.scale}
            </span>
          </span>
        </Field>
      )}
      {type.shape.kind === 'circle' && (
        <Field label="Dlouhý text">
          <Seg
            testid="label-long"
            value={type.shape.long}
            options={[
              ['oval', 'Protáhnout do oválu'],
              ['shrink', 'Zmenšit písmo'],
            ]}
            on={(longText) => upd({ longText })}
          />
        </Field>
      )}
      <Divider type={type} upd={upd} />
    </>
  );
}
