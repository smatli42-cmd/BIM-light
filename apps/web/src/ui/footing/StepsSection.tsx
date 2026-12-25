// Odskoky základové spáry vybraného pasu (Z3, maketa N5): tabulka od začátku / výška, překrytí a přidání. Výška, která
// nevyjde na celé tvárnice, se nezapíše a program nabídne nejbližší dvě (návrh Z3, příklad 4).
import { parseNumber, stepChoices, stepModule, type FootingSolved, type FootingStep } from '@bim-light/core';
import { useState } from 'preact/hooks';
import {
  addStep,
  hoverAlong,
  hoveredAlong,
  openUnrolled,
  unrolledOpen,
} from '../../session/footing-along.ts';
import type { Session } from '../../session/session.ts';
import { IconButton } from '../icons/Icon.tsx';
import { Section } from '../infobox/Section.tsx';
import { Input } from '../kit/Input.tsx';
import { MmField, type Update } from './fields.tsx';

const num = (text: string) => parseNumber(text.trim().replace('−', '-'));

interface Asked {
  readonly value: number;
  readonly choices: readonly number[];
}

/** Zadaná výška nevyjde na tvárnice: dvě nejbližší k výběru. */
function Choices(p: { module: number | null; asked: Asked; onPick: (drop: number) => void }) {
  return (
    <tr>
      <td />
      <td colSpan={3} data-testid="footing-step-choices">
        <p class="muted">
          {p.asked.value} nevyjde na tvárnice {p.module}. Použij:
        </p>
        <div class="ib-buttons">
          {p.asked.choices.map((c) => (
            <button key={c} data-testid={`footing-step-choice-${c}`} onClick={() => p.onPick(c)}>
              {c}
            </button>
          ))}
        </div>
      </td>
    </tr>
  );
}

/** Číselné pole v tabulce odskoků. */
function Cell(p: { testid: string; label: string; value: number; onSet: (v: number) => void }) {
  return (
    <td>
      <Input
        data-testid={p.testid}
        aria-label={p.label}
        value={String(Math.round(p.value)).replace('-', '−')}
        onChange={(e) => {
          const v = num(e.currentTarget.value);
          if (Number.isFinite(v)) p.onSet(v);
        }}
      />
    </td>
  );
}

function StepRow({ s, f, step, no }: { s: Session; f: FootingSolved; step: FootingStep; no: number }) {
  const [asked, setAsked] = useState<Asked | null>(null);
  const update = (p: object) =>
    s.run('footing.updateStep', { footingId: f.footing.id, stepId: step.id, ...p });
  const setDrop = (drop: number) => {
    const choices = stepChoices(f.type, drop);
    setAsked(choices.length ? { value: drop, choices } : null);
    if (!choices.length) update({ drop });
  };
  return (
    <>
      <tr
        class={hoveredAlong(s) === step.id ? 'lit' : ''}
        data-testid="footing-step"
        onMouseEnter={() => hoverAlong(s, step.id)}
        onMouseLeave={() => hoverAlong(s, null)}
      >
        <td>{no}</td>
        <Cell
          testid={`footing-step-at-${no}`}
          label={`Odskok ${no} od začátku (mm)`}
          value={step.at}
          onSet={(at) => update({ at: Math.max(0, at) })}
        />
        <Cell
          testid={`footing-step-drop-${no}`}
          label={`Výška odskoku ${no} (mm)`}
          value={step.drop}
          onSet={setDrop}
        />
        <td>
          <IconButton
            icon="close"
            label={`Odebrat odskok ${no}`}
            testid={`footing-step-remove-${no}`}
            onClick={() => s.run('footing.removeStep', { footingId: f.footing.id, stepId: step.id })}
          />
        </td>
      </tr>
      {asked && <Choices module={stepModule(f.type)} asked={asked} onPick={setDrop} />}
    </>
  );
}

export function AddStep({ s, f }: { s: Session; f: FootingSolved }) {
  return (
    <button data-testid="footing-step-add" onClick={() => addStep(s, f.footing.id)}>
      Přidat odskok
    </button>
  );
}

export function StepsSection({ s, f, update }: { s: Session; f: FootingSolved; update: Update }) {
  const { id } = f.footing;
  const steps = [...(f.footing.steps ?? [])].sort((a, b) => a.at - b.at);
  return (
    <Section
      title="Odskoky"
      info="Odskok snižuje základovou spáru, horní líc zůstává."
      testid="footing-steps"
    >
      <table class="ft-walls ft-steps">
        <thead>
          <tr>
            <th />
            <th>od začátku</th>
            <th>výška</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {steps.map((step, i) => (
            <StepRow key={step.id} s={s} f={f} step={step} no={i + 1} />
          ))}
        </tbody>
      </table>
      <MmField
        label="Překrytí betonu v odskoku (mm)"
        testid="footing-step-overlap"
        title="Prázdné = podle typu"
        value={f.values.stepOverlap}
        onSet={(stepOverlap) => update({ stepOverlap })}
      />
      <AddStep s={s} f={f} />
      {!unrolledOpen(s, id) && (
        <button data-testid="footing-unrolled" onClick={() => openUnrolled(s, id)}>
          Rozvinutý pas
        </button>
      )}
      <label class="check">
        <input type="checkbox" disabled data-testid="footing-steps-terrain" />
        Podle terénu
      </label>
      <p class="muted">Až bude v projektu terén, program navrhne odskoky sám.</p>
    </Section>
  );
}
