// Nabídka ▾ v poli míry (schválená maketa S1): Číslo, Míra, Vzorec a rychlé volby. Volba jen zapíše vzorec, který jde
// dál přepsat; „Nová míra z této hodnoty“ z čísla udělá míru šablony (itemTemplate.measureFrom).
import {
  evaluateDraft,
  formulaAt,
  formulaValue,
  parsePath,
  sameFormula,
  sizeExpr,
  type CustomTemplate,
  type Formula,
  type PartDef,
} from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { setTemplateUi, templateEvaluation } from '../../session/template-editor.ts';
import { insertTarget } from '../../session/template-insert.ts';
import { Chevron } from '../kit/Chevron.tsx';
import { writeFormula } from './FormulaField.tsx';
import { NewMeasure } from './NewMeasure.tsx';
import { Pop, PopItem, PopSub } from './pop.tsx';
import { paramText, partIcon, shownValue } from './texts.ts';

const SIZE_NAME = { dx: 'šířka', dy: 'hloubka', dz: 'výška' } as const;
type SizeField = keyof typeof SIZE_NAME;
const FULL = { dx: 'Přes celou šířku kusu', dy: 'Přes celou hloubku kusu', dz: 'Přes celou výšku kusu' };
const AXIS = { dx: 'x', dy: 'y', dz: 'z' } as const;
/** Se kterým vlastním rozměrem se pole nejčastěji shoduje (čtvercová noha). */
const TWIN: Readonly<Record<SizeField, SizeField>> = { dx: 'dy', dy: 'dx', dz: 'dx' };

interface MenuProps {
  readonly s: Session;
  readonly t: CustomTemplate;
  readonly path: string;
  /** Nadpis „Hloubka · díl Noha“. */
  readonly title: string;
  readonly testid: string;
  /** Kontrola: míra se vloží na místo kurzoru, vzorec se nepřepíše. */
  readonly insert?: boolean;
  /** Pole rozměru nebo polohy dílu – nabídne i volby podle ostatních rozměrů. */
  readonly part?: PartDef;
  readonly field?: SizeField | 'x' | 'y' | 'z';
}

const isSize = (f: string | undefined): f is SizeField => f !== undefined && f in SIZE_NAME;

function Quick(p: MenuProps & { write: (f: Formula) => void; now: Formula | undefined }) {
  const { t, part, field, write } = p;
  if (!part || !field) return null;
  const same = (f: Formula | undefined) => p.now !== undefined && f !== undefined && sameFormula(p.now, f);
  const twin = isSize(field) ? part[TWIN[field]] : undefined;
  const full = isSize(field) ? sizeExpr(t, AXIS[field], part.id) : null;
  const others = t.parts.filter((o) => o.id !== part.id && o[field] !== undefined);
  return (
    <>
      <div class="tpl-sep" />
      {isSize(field) && twin !== undefined && (
        <PopItem
          icon="tpl-same"
          label={`Stejná jako ${SIZE_NAME[TWIN[field]]} dílu`}
          note={String(twin)}
          testid="tpl-fm-twin"
          onClick={() => write(twin)}
        />
      )}
      {full !== null && (
        <PopItem
          icon="place-fill"
          label={isSize(field) ? FULL[field] : ''}
          note={full}
          current={same(full)}
          testid="tpl-fm-full"
          onClick={() => write(full)}
        />
      )}
      {others.length > 0 && (
        <PopSub icon="tpl-same" label="Stejná jako jiný díl" title="Stejná jako díl" testid="tpl-fm-other">
          {others.map((o) => (
            <PopItem
              key={o.id}
              icon={partIcon(o)}
              label={o.name}
              note={String(o[field])}
              testid={`tpl-fm-other-${o.id}`}
              onClick={() => write(o[field] ?? 0)}
            />
          ))}
        </PopSub>
      )}
    </>
  );
}

function Measures(p: MenuProps & { write: (f: Formula) => void; now: Formula | undefined }) {
  const values = templateEvaluation(p.s, p.t).values;
  const own = p.path.startsWith('derived.') ? p.path.slice(8) : '';
  const keys = [
    ...p.t.params.map((m) => ({ key: m.key, note: paramText(m, values[m.key]) })),
    ...(p.t.derived ?? [])
      .filter((x) => x.key !== own)
      .map((x) => ({ key: x.key, note: shownValue(values[x.key] ?? null) ?? '' })),
  ];
  const now = keys.find((k) => k.key === String(p.now ?? '').trim())?.key;
  return (
    <PopSub
      icon="tpl-link"
      label="Míra"
      note={now}
      current={!!now}
      title="Míra šablony"
      testid="tpl-fm-measure"
    >
      {keys.map((k) => (
        <PopItem
          key={k.key}
          icon="tpl-measure"
          label={k.key}
          note={k.note}
          current={k.key === now}
          testid={`tpl-fm-measure-${k.key}`}
          onClick={() => p.write(k.key)}
        />
      ))}
    </PopSub>
  );
}

/** Číslo, Míra a Vzorec – čím je hodnota teď, je tučně. V kontrole se míra jen vloží na místo kurzoru. */
function Kinds(p: MenuProps & { close: () => void; write: (f: Formula) => void; now: Formula | undefined }) {
  const { now, write } = p;
  // Do šablony se píše hodnota pro výchozí míry; zkoušené míry ji nemění.
  const v = now === undefined ? null : formulaValue(now, evaluateDraft(p.t, {}, p.s.model.profiles).values);
  const isNumber = now !== undefined && Number.isFinite(Number(now));
  const isMeasure = p.t.params.some((m) => m.key === String(now ?? '').trim());
  const focus = () => {
    p.close();
    document.querySelector<HTMLInputElement>(`[data-testid="${p.testid}"]`)?.focus();
  };
  const insert = (f: Formula) => {
    focus();
    // Pole se k vkládání přihlásí až po překreslení.
    setTimeout(() => insertTarget()?.(String(f)));
  };
  return (
    <>
      {!p.insert && (
        <PopItem
          icon="tpl-number"
          label="Číslo"
          note={shownValue(v) ?? undefined}
          current={isNumber}
          disabled={typeof v !== 'number'}
          testid="tpl-fm-number"
          onClick={() => write(Math.round(Number(v) * 10) / 10)}
        />
      )}
      <Measures {...p} write={p.insert ? insert : write} now={now} />
      <PopItem
        icon="tpl-fx"
        label="Vzorec"
        current={!isNumber && !isMeasure && now !== undefined}
        testid="tpl-fm-formula"
        onClick={focus}
      />
    </>
  );
}

function Body(p: MenuProps & { close: () => void }) {
  const [naming, setNaming] = useState(false);
  const at = parsePath(p.t, p.path);
  const now = at ? formulaAt(p.t, at) : undefined;
  const v = now === undefined ? null : formulaValue(now, templateEvaluation(p.s, p.t).values);
  const write = (f: Formula) => (p.close(), writeFormula(p.s, p.t, p.path, String(f)), undefined);
  if (naming) return <NewMeasure s={p.s} t={p.t} path={p.path} close={p.close} />;
  return (
    <>
      <h5>{p.title}</h5>
      <Kinds {...p} write={write} now={now} />
      <Quick {...p} write={write} now={now} />
      {typeof v === 'number' && (
        <>
          <div class="tpl-sep" />
          <PopItem
            icon="tpl-plus"
            label="Nová míra z této hodnoty…"
            testid="tpl-fm-new"
            onClick={() => setNaming(true)}
          />
        </>
      )}
    </>
  );
}

export function FieldMenu(p: MenuProps) {
  return (
    <Pop
      class="tpl-mfb"
      testid={`${p.testid}-menu`}
      label="Volby hodnoty"
      title="Číslo, míra, vzorec a rychlé volby"
      button={<Chevron />}
      onToggle={(open) => setTemplateUi(p.s, p.t.id, { menu: open ? 'field' : null })}
    >
      {(close) => <Body {...p} close={close} />}
    </Pop>
  );
}
