// Nabídka „Umístit ▾“ u polohy dílu (schválená maketa S1): volby osy dává jádro (placementsOf), volba je jeden příkaz
// itemTemplate.placePart = jeden krok Zpět. Volba s druhým dílem má podnabídku dílů i se vzorcem, který zapíše.
import {
  placementsOf,
  type CustomTemplate,
  type PartDef,
  type Placement,
  type PlaceMode,
  type TemplateAxis,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { setTemplateUi, templateEvaluation } from '../../session/template-editor.ts';
import type { IconName } from '../icons/paths.ts';
import { Chevron } from '../kit/Chevron.tsx';
import { Pop, PopItem, PopSub } from './pop.tsx';
import { num, partIcon, solidsOf } from './texts.ts';

const ICON: Readonly<Record<PlaceMode, IconName>> = {
  start: 'place-start',
  center: 'place-center',
  end: 'place-end',
  fill: 'place-fill',
  equal: 'place-equal',
  after: 'place-after',
  stretchStart: 'place-floor',
  stretchTo: 'place-under',
};
const HEAD = { x: 'Vodorovně', y: 'Do hloubky', z: 'Svisle' } as const;
const FOOT = {
  x: 'Na střed zapíše (šířka - šířka dílu) / 2.',
  y: 'Na střed zapíše (hloubka - hloubka dílu) / 2.',
  z: 'Volba zapíše vzorce do polí Od podlahy a Výška.',
} as const;
const SUB = { stretchTo: 'Až pod díl', after: 'Za díl' } as const;

const icon = (axis: TemplateAxis, mode: PlaceMode): IconName =>
  axis === 'z' && mode === 'start'
    ? 'place-floor'
    : axis === 'z' && mode === 'after'
      ? 'place-ontop'
      : ICON[mode];

/** Vzorec, který volba s druhým dílem zapíše (u „až pod díl“ rozměr, jinak poloha). */
function noteOf(axis: TemplateAxis, mode: PlaceMode, patch: NonNullable<Placement['patch']>): string {
  const f = mode === 'stretchTo' ? patch[`d${axis}`] : patch[axis];
  return f === undefined ? '' : String(f);
}

const iconOf = (t: CustomTemplate, id: string): IconName => {
  const p = t.parts.find((x) => x.id === id);
  return p ? partIcon(p) : 'cube';
};

function Choice(p: {
  t: CustomTemplate;
  axis: TemplateAxis;
  o: Placement;
  note?: string | undefined;
  pick: (other?: string) => void;
}) {
  const { axis, o } = p;
  const base = { icon: icon(axis, o.mode), label: o.label, current: o.current };
  if (!o.others)
    return <PopItem {...base} note={p.note} testid={`tpl-pl-${o.mode}`} onClick={() => p.pick()} />;
  const title = axis === 'z' && o.mode === 'after' ? 'Na díl' : SUB[o.mode as keyof typeof SUB];
  return (
    <PopSub {...base} title={title} testid={`tpl-pl-${o.mode}`}>
      {o.others.map((x) => (
        <PopItem
          key={x.partId}
          icon={iconOf(p.t, x.partId)}
          label={x.name}
          note={noteOf(axis, o.mode, x.patch)}
          testid={`tpl-pl-${o.mode}-${x.partId}`}
          onClick={() => p.pick(x.partId)}
        />
      ))}
    </PopSub>
  );
}

type PlaceProps = { s: Session; t: CustomTemplate; part: PartDef; axis: TemplateAxis };

function Choices({ s, t, part, axis, close }: PlaceProps & { close: () => void }) {
  const z = solidsOf(templateEvaluation(s, t), part.id)[0]?.z;
  return (
    <>
      {placementsOf(t, part.id, axis).map((o) => (
        <Choice
          key={o.mode}
          t={t}
          axis={axis}
          o={o}
          note={axis === 'z' && o.mode === 'start' && z !== undefined ? `od podlahy ${num(z)}` : undefined}
          pick={(otherId) => {
            close();
            s.run('itemTemplate.placePart', {
              ...{ id: t.id, partId: part.id, axis, mode: o.mode },
              ...(otherId && { otherId }),
            });
          }}
        />
      ))}
    </>
  );
}

export function PlaceMenu(x: PlaceProps) {
  const { s, t, part, axis } = x;
  return (
    <Pop
      side
      class="btn-link tpl-place"
      testid={`tpl-place-${axis}`}
      title={`Umístit díl ${part.name}: ${HEAD[axis].toLowerCase()}`}
      button={
        <>
          Umístit
          <Chevron />
        </>
      }
      onToggle={(open) => setTemplateUi(s, t.id, { menu: open ? 'field' : null })}
    >
      {(close) => (
        <>
          <h5>{`${HEAD[axis]} · díl ${part.name}`}</h5>
          <Choices {...x} close={close} />
          <p class="tpl-foot">{FOOT[axis]}</p>
        </>
      )}
    </Pop>
  );
}
