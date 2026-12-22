// Opakování a zrcadlení dílu (schválená maketa S1): počet kopií, krok jako pole míry a zrcadlová kopie. Vzorce kopií
// jsou společné; směr kroku (dozadu, do šířky, nahoru) jde změnit odkazem u kroku.
import { repeatStep, type PartDef } from '@bim-light/core';
import { templateEvaluation } from '../../session/template-editor.ts';
import { Chevron } from '../kit/Chevron.tsx';
import { FieldMenu } from './FieldMenu.tsx';
import { FormulaField } from './FormulaField.tsx';
import { Row, Segments } from './inputs.tsx';
import type { PartProps } from './PartPanel.tsx';
import { Pop, PopItem } from './pop.tsx';
import { count, REPEAT_AXES, solidsOf } from './texts.ts';

type RepeatAxis = (typeof REPEAT_AXES)[number][0];
const AXIS = { dx: 'x', dy: 'y', dz: 'z' } as const;
type Repeat = NonNullable<PartDef['repeat']>;

function Count({ s, t, p, set }: PartProps & { set: (r: Repeat | null) => void }) {
  const value = p.repeat?.count ?? 1;
  const n = Number(value);
  const path = `parts.${p.id}.repeat.count`;
  const menu = p.repeat && (
    <FieldMenu s={s} t={t} path={path} title={`Počet · díl ${p.name}`} testid="tpl-f-count" />
  );
  if (!Number.isFinite(n))
    return <FormulaField s={s} t={t} path={path} testid="tpl-f-count" label="Počet kopií" menu={menu} />;
  const to = (next: number) => {
    if (next <= 1) return set(null);
    set(p.repeat ? { ...p.repeat, count: next } : { count: next, dy: repeatStep(t, p.id, 'y') });
  };
  return (
    <span class="tpl-stp">
      <button
        type="button"
        aria-label="Méně"
        data-testid="tpl-count-minus"
        disabled={n <= 1}
        onClick={() => to(n - 1)}
      >
        −
      </button>
      <output data-testid="tpl-count">{n}</output>
      <button
        type="button"
        aria-label="Více"
        data-testid="tpl-count-plus"
        disabled={n >= 50}
        onClick={() => to(n + 1)}
      >
        +
      </button>
      {menu}
    </span>
  );
}

/** Směr kroku: krok přejde do jiné osy (vzorec podle ní). */
function Direction({ t, p, axis, set }: PartProps & { axis: RepeatAxis; set: (r: Repeat | null) => void }) {
  return (
    <Pop
      class="btn-link tpl-place"
      testid="tpl-repeat-dir"
      button={
        <>
          Směr
          <Chevron />
        </>
      }
    >
      {(close) => (
        <>
          <h5>{`Kopie dílu ${p.name}`}</h5>
          {REPEAT_AXES.map(([k, name]) => (
            <PopItem
              key={k}
              icon="place-after"
              label={`${name.charAt(0).toUpperCase()}${name.slice(1)}`}
              current={k === axis}
              testid={`tpl-repeat-${k}`}
              onClick={() => {
                close();
                if (k !== axis) set({ count: p.repeat?.count ?? 2, [k]: repeatStep(t, p.id, AXIS[k]) });
              }}
            />
          ))}
        </>
      )}
    </Pop>
  );
}

/** Krok kopií v každém použitém směru. */
function Steps(x: PartProps & { set: (r: Repeat | null) => void }) {
  const { s, t, p, set } = x;
  const axes = REPEAT_AXES.filter(([k]) => p.repeat?.[k] !== undefined);
  return (
    <>
      {axes.map(([k, name], i) => {
        const path = `parts.${p.id}.repeat.${k}`;
        const testid = `tpl-f-step-${k}`;
        const title = `Krok ${name} · díl ${p.name}`;
        return (
          <div class="tpl-field" key={k}>
            <div class="tpl-fl">
              <span>{`Krok ${name}`}</span>
              {i === 0 && axes.length === 1 && <Direction {...x} axis={k} set={set} />}
            </div>
            <FormulaField
              s={s}
              t={t}
              path={path}
              testid={testid}
              label={title}
              menu={<FieldMenu s={s} t={t} path={path} title={title} testid={testid} />}
            />
          </div>
        );
      })}
    </>
  );
}

export function PartRepeat(x: PartProps) {
  const { s, t, p } = x;
  const run = (patch: Record<string, unknown>) =>
    s.run('itemTemplate.setPart', { id: t.id, partId: p.id, ...patch });
  const set = (repeat: Repeat | null) => run({ repeat });
  const n = solidsOf(templateEvaluation(s, t), p.id).length;
  return (
    <>
      <Row label="Počet">
        <Count {...x} set={set} />
      </Row>
      <Steps {...x} set={set} />
      <span class="tpl-fl">Zrcadlit</span>
      <Segments
        value={p.mirror ?? 'no'}
        testid="tpl-mirror"
        label="Zrcadlit"
        items={[
          ['no', 'Ne'],
          ['x', 'Do šířky'],
          ['y', 'Do hloubky'],
        ]}
        on={(v) => run({ mirror: v === 'no' ? null : v })}
      />
      {n > 1 && (
        <p class="tpl-msg" data-testid="tpl-together">
          {`Dohromady ${count(n, 'kus', 'kusy', 'kusů')}. Kopie se řídí stejnými vzorci.`}
        </p>
      )}
    </>
  );
}
