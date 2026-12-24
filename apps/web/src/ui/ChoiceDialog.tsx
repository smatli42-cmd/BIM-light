// Okno otázky s více odpověďmi (session/choice.ts): výchozí odpověď má fokus, takže Enter nic nepřepíše.
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import { answerChoice, openChoice, type Choice } from '../session/choice.ts';
import type { Session } from '../session/session.ts';
import { Button } from './kit/Button.tsx';
import { Dialog } from './kit/Dialog.tsx';

function Question({ s, choice }: { s: Session; choice: Choice }) {
  const foot = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => foot.current?.querySelector<HTMLElement>('.btn-primary')?.focus(), []);
  const [first, ...others] = choice.options;
  return (
    <Dialog
      title={choice.title}
      testid="choice-dialog"
      size="sm"
      modal
      onClose={() => answerChoice(s, null)}
      footStart={<Button onClick={() => answerChoice(s, null)}>Zrušit</Button>}
      footEnd={
        <span class="btn-row" ref={foot}>
          {others.map((o) => (
            <Button
              key={o.id}
              kind={o.danger ? 'danger' : 'normal'}
              testid={`choice-${o.id}`}
              onClick={() => answerChoice(s, o.id)}
            >
              {o.label}
            </Button>
          ))}
          {first && (
            <Button kind="primary" testid={`choice-${first.id}`} onClick={() => answerChoice(s, first.id)}>
              {first.label}
            </Button>
          )}
        </span>
      }
    >
      <p>{choice.text}</p>
    </Dialog>
  );
}

export function ChoiceDialog({ s }: { s: Session }) {
  // Projekt se vyměnil (jiné sezení): otázka k němu končí bez odpovědi.
  useEffect(() => () => answerChoice(s, null), []);
  const choice = openChoice(s);
  return choice && <Question key={choice.title} s={s} choice={choice} />;
}
