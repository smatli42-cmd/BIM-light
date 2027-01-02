// Řádky levého panelu okna Vzhled výkazu: popisek vlevo, pole vpravo. Číslo se zapíše Enterem nebo opuštěním pole;
// barva se v náhledu mění hned a zapíše se až po zavření výběru.
import type { ComponentChildren } from 'preact';
import { Input } from '../kit/Input.tsx';
import { typedNumber } from '../kit/typed-number.ts';
import type { Look, LookChange } from './use-look.ts';

export function Row(p: { label: string; children: ComponentChildren; for?: string }) {
  return (
    <div class="tl-row">
      {p.for ? <label for={p.for}>{p.label}</label> : <span>{p.label}</span>}
      <span class="tl-inline">{p.children}</span>
    </div>
  );
}

interface NumProps {
  readonly label: string;
  readonly testid: string;
  readonly value: number;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly on: (v: number) => void;
}

/** Číslo v mm. */
export function Num(p: NumProps) {
  const v = Number(p.value.toFixed(2));
  return (
    <>
      <Input
        type="number"
        data-testid={p.testid}
        aria-label={`${p.label} v mm`}
        value={v}
        min={p.min}
        max={p.max}
        step={p.step}
        onChange={(e) => {
          const next = typedNumber(e.currentTarget.value, { min: p.min, max: p.max });
          if (Number.isFinite(next) && next !== v) p.on(next);
        }}
      />
      <span class="muted">mm</span>
    </>
  );
}

export const NumRow = (p: NumProps) => (
  <Row label={p.label}>
    <Num {...p} />
  </Row>
);

/** Barva z výběru systému; `change` řekne, co se barvou na vzhledu změní. */
export function Color(p: {
  l: Look;
  label: string;
  testid: string;
  value: string;
  change: (color: string) => LookChange;
}) {
  return (
    <input
      type="color"
      aria-label={p.label}
      data-testid={p.testid}
      value={p.value}
      onInput={(e) => p.l.show(p.change(e.currentTarget.value))}
      onChange={(e) => p.l.set(p.change(e.currentTarget.value))}
    />
  );
}
