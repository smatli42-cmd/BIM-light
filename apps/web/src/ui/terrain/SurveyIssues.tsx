// Seznam nejasných bodů zaměření a karta s odpověďmi (maketa DX2); používá ho průvodce i info box terénu.
import { useState } from 'preact/hooks';
import type { SurveyPoint } from '@bim-light/core';
import { Icon } from '../icons/Icon.tsx';
import { Button } from '../kit/Button.tsx';
import { readNumber, cz } from './parts.tsx';
import { outcomeOf, questionOf, type Answer } from './survey-answers.ts';

export interface Decide {
  readonly height: (index: number, z: number) => void;
  readonly accept: (index: number) => void;
  readonly exclude: (index: number) => void;
}
export interface Issue {
  readonly index: number;
  /** Bod, jak čekal, a jak je na tom teď. */
  readonly was: SurveyPoint;
  readonly now: SurveyPoint;
}

export function WriteHeight(p: { near: number | undefined; label?: string; set: (z: number) => void }) {
  const { near, set } = p;
  const [text, setText] = useState(near === undefined ? '' : cz(near, 2));
  const z = readNumber(text);
  return (
    <form
      class="tw-write"
      onSubmit={(e) => {
        e.preventDefault();
        if (z !== null) set(z);
      }}
    >
      <span class="tw-meters">
        <input
          type="text"
          inputMode="decimal"
          autoFocus
          aria-label={p.label ?? 'Výška bodu'}
          data-testid="survey-write"
          value={text}
          onFocus={(e) => e.currentTarget.select()}
          onInput={(e) => setText(e.currentTarget.value)}
        />
        <u>m</u>
      </span>
      <Button kind="primary" small disabled={z === null} testid="survey-write-ok" onClick={() => z !== null && set(z)}>
        Zapsat
      </Button>
    </form>
  );
} // prettier-ignore

/** Otázka k jednomu bodu. `key` podle bodu, ať se rozepsaná výška nepřenese na jiný. */
export function AnswerCard({ issue, decide }: { issue: Issue; decide: Decide }) {
  const [writing, setWriting] = useState(false);
  const { index, was, now } = issue;
  const q = questionOf(was);
  const chosen = (a: Answer) =>
    now.state !== 'waiting' &&
    (a.kind === 'exclude'
      ? now.state === 'excluded'
      : a.kind === 'height'
        ? !now.state && now.z === a.z
        : a.kind === 'accept' && !now.state && now.z === was.z);
  const give = (a: Answer) => {
    setWriting(a.kind === 'write');
    if (a.kind === 'height') decide.height(index, a.z);
    if (a.kind === 'accept') decide.accept(index);
    if (a.kind === 'exclude') decide.exclude(index);
  };
  return (
    <div class="tw-answer" data-testid="survey-answer">
      <b>{q.ask}</b>
      <div class="tw-seg" role="group" aria-label={q.ask}>
        {q.answers.map((a) => (
          <button
            type="button"
            key={a.label}
            aria-pressed={chosen(a) || (a.kind === 'write' && writing)}
            data-testid={`survey-answer-${a.kind}`}
            onClick={() => give(a)}
          >
            {a.label}
          </button>
        ))}
      </div>
      {writing && <WriteHeight near={was.near} set={(z) => (setWriting(false), decide.height(index, z))} />}
      <small>{q.hint}</small>
    </div>
  );
}

export function IssueList(p: {
  issues: readonly Issue[];
  picked: number | null;
  pick: (index: number) => void;
  /** Karta s odpověďmi pod vybraným řádkem (bez kresby). */
  decide?: Decide;
}) {
  return (
    <div class="tw-issues">
      {p.issues.slice(0, 200).map((i) => {
        const [q, on] = [questionOf(i.was), i.index === p.picked];
        return (
          <div key={i.index}>
            <button
              type="button"
              class={`tw-issue${on ? ' on' : ''}`}
              aria-pressed={on}
              data-testid="survey-issue"
              onClick={() => p.pick(i.index)}
            >
              <Icon name="tpl-warn" size={17} />
              <span>
                <b>{q.title}</b>
                <small>{q.detail}</small>
              </span>
              <em>{outcomeOf(i.now)}</em>
            </button>
            {on && p.decide && <AnswerCard issue={i} decide={p.decide} />}
          </div>
        );
      })}
      {p.issues.length > 200 && <p class="tw-hint">… a dalších {cz(p.issues.length - 200, 0)}</p>}
    </div>
  );
}
