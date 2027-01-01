// Kóty měr v kresbě (schválená maketa A2, S1): klik na kótu míry ji přepíše (zkoušená hodnota – výchozí se nemění),
// při psaní vzorce klik vloží jméno míry do pole. Nástroj Kóta míry udělá míru z šedého čísla.
import { type CustomTemplate, type TemplateDim } from '@bim-light/core';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { setTemplateUi, templateUi, trialOf, tryMeasure } from '../../session/template-editor.ts';
import { insertTarget } from '../../session/template-insert.ts';
import { NewMeasure } from './NewMeasure.tsx';
import { dimText, type DimLayout } from './stage-dims.ts';
import { selectOnOpen } from '../kit/select-on-open.ts';
import { typedNumber } from '../kit/typed-number.ts';
import { num, rangeText } from './texts.ts';

interface Props {
  readonly s: Session;
  readonly t: CustomTemplate;
  readonly l: DimLayout;
  /** px na bod obrázku. */
  readonly scale: number;
}

const at = (l: DimLayout, scale: number) => ({ left: `${l.x * scale}px`, top: `${l.y * scale}px` });
const cls = (l: DimLayout) => `tpl-kd al-${l.align} t-${l.dim.kind}`;

/** Stisk v poli nebo okénku nad kresbou nesmí v kresbě zrušit výběr dílu. */
const stay = (e: PointerEvent) => e.stopPropagation();

function Edit({ s, t, l, scale }: Props) {
  const ref = useRef<HTMLInputElement>(null);
  const p = t.params.find((x) => x.key === l.dim.key);
  useLayoutEffect(() => selectOnOpen(ref.current), []);
  const done = () => setTemplateUi(s, t.id, { editing: null });
  const commit = () => {
    if (!p || templateUi(t.id).editing !== p.key) return;
    const v = typedNumber(ref.current?.value ?? '');
    if (Number.isFinite(v)) tryMeasure(s, t, p.key, v);
    else done();
  };
  if (!p) return null;
  const [limits, step] = rangeText(p).split(' · ');
  return (
    <span class={`${cls(l)} ed`} style={at(l, scale)} onPointerDown={stay}>
      {p.key}
      <input
        ref={ref}
        data-testid={`tpl-dim-input-${p.key}`}
        aria-label={`${p.label} – zkoušená hodnota`}
        inputMode="decimal"
        defaultValue={num(l.dim.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit();
          else if (e.key === 'Escape') done();
          else return;
          e.preventDefault();
          e.stopPropagation();
        }}
      />
      <span class="tpl-kdh">
        {limits && <b>{limits}</b>}
        {`${limits ? ' · ' : ''}${step ? `${step} · ` : ''}Enter potvrdí`}
      </span>
    </span>
  );
}

/** Co udělá klik na kótu; null = jen popisek. */
function action(s: Session, t: CustomTemplate, d: TemplateDim, name: () => void): (() => void) | null {
  const u = templateUi(t.id);
  if (d.kind === 'measure' && d.key) return () => setTemplateUi(s, t.id, { editing: d.key ?? null });
  if (d.kind === 'relation')
    return () => setTemplateUi(s, t.id, { part: null, flex: false, open: 'rules', expanded: d.key ?? null });
  return d.kind === 'number' && u.dimTool && d.path ? name : null;
}

const TITLE = {
  measure: 'Klikni a přepiš číslo',
  relation: 'Dopočítaná hodnota – klik ukáže její vzorec',
  number: 'Klikni a udělej z čísla míru šablony',
  finding: '',
} as const;

function One(x: Props) {
  const { s, t, l, scale } = x;
  const { dim } = l;
  const [naming, setNaming] = useState(false);
  if (dim.key && templateUi(t.id).editing === dim.key) return <Edit {...x} />;
  const run = action(s, t, dim, () => setNaming(true));
  const hot = dim.key && dim.key in trialOf(t) ? ' hot' : '';
  const body = (
    <>
      {dim.key && `${dim.key} `}
      <b>{dimText(dim, num(dim.value))}</b>
    </>
  );
  const props = {
    class: `${cls(l)}${hot}`,
    style: at(l, scale),
    'data-testid': `tpl-dim-${dim.key ?? dim.path ?? dim.kind}`,
  };
  const press = (e: PointerEvent) => {
    const insert = insertTarget();
    e.stopPropagation();
    if (!insert || !dim.key) return;
    e.preventDefault(); // pole se vzorcem si nechá kurzor
    insert(dim.key);
  };
  const click = () => void (insertTarget() || run?.());
  return (
    <>
      {run ? (
        <button
          type="button"
          {...props}
          title={TITLE[dim.kind]}
          onPointerDown={press}
          onMouseDown={keepField}
          onClick={click}
        >
          {body}
        </button>
      ) : (
        <span {...props}>{body}</span>
      )}
      {naming && dim.path && (
        <div class="menu tpl-menu tpl-dimnew" style={at(l, scale)} onPointerDown={stay}>
          <NewMeasure s={s} t={t} path={dim.path} close={() => setNaming(false)} />
        </div>
      )}
    </>
  );
}

/** Stisk na kótě nesmí vzít kurzor rozepsanému vzorci. */
const keepField = (e: MouseEvent) => void (insertTarget() && e.preventDefault());

export function StageDims(p: Omit<Props, 'l'> & { list: readonly DimLayout[] }) {
  return (
    <>
      {p.list.map((l) => (
        <One
          key={`${l.dim.dir}${l.dim.side}${l.dim.key ?? l.dim.path ?? l.dim.kind}`}
          s={p.s}
          t={p.t}
          l={l}
          scale={p.scale}
        />
      ))}
    </>
  );
}

export const DimLines = ({ list }: { list: readonly DimLayout[] }) => (
  <>
    {list.map((l, i) => (
      <g key={i} class={`tpl-dm t-${l.dim.kind}`}>
        <path class="x" d={l.ext} />
        <path d={l.line} />
      </g>
    ))}
  </>
);
