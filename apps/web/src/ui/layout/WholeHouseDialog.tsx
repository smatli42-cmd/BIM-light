// Okno Celý dům (návrhy 30. 12., B2): úhel a střed otočení, nebo posun v číslech. Nic se nevybírá – příkaz
// building.transform vezme všechna podlaží i skryté a zamčené prvky; pozemek a terén stojí.
import { modelEnvelope, parseNumber } from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { closeWholeHouse, wholeHouse, type WholeHouseMode } from '../../session/whole-house.ts';
import { Button } from '../kit/Button.tsx';
import { Dialog } from '../kit/Dialog.tsx';
import { useSession } from '../use-session.ts';

/** Střed domu na celé milimetry; prázdný projekt = počátek. */
function houseCenter(s: Session) {
  const e = modelEnvelope(s.model);
  if (!e) return { x: 0, y: 0 };
  return { x: Math.round((e.min.x + e.max.x) / 2), y: Math.round((e.min.y + e.max.y) / 2) };
}

function Field(p: {
  label: string;
  testid: string;
  value: string;
  first?: boolean;
  onSet: (v: string) => void;
}) {
  return (
    <label>
      {p.label}
      <input
        data-testid={p.testid}
        inputMode="decimal"
        value={p.value}
        autoFocus={!!p.first}
        onInput={(e) => p.onSet(e.currentTarget.value)}
      />
    </label>
  );
}

const TEXTS: Record<WholeHouseMode, { title: string; ok: string; x: string; y: string }> = {
  turn: { title: 'Otočit celý dům', ok: 'Otočit', x: 'Střed otáčení X (mm)', y: 'Střed otáčení Y (mm)' },
  move: { title: 'Přesunout celý dům', ok: 'Přesunout', x: 'Doprava (mm)', y: 'Nahoru (mm)' },
};

function WholeHouse({ s, mode }: { s: Session; mode: WholeHouseMode }) {
  const turn = mode === 'turn';
  const [angle, setAngle] = useState('');
  const start = turn ? houseCenter(s) : { x: 0, y: 0 };
  const [x, setX] = useState(String(start.x));
  const [y, setY] = useState(String(start.y));
  const text = TEXTS[mode];
  const point = { x: parseNumber(x), y: parseNumber(y) };
  const angleDeg = parseNumber(angle);
  const ok =
    Number.isFinite(point.x + point.y) && (turn ? Number.isFinite(angleDeg) : !!(point.x || point.y));
  const close = () => closeWholeHouse(s);
  const run = () => {
    if (s.run('building.transform', turn ? { angleDeg, center: point } : { vector: point }).ok) close();
  };
  return (
    <Dialog
      title={text.title}
      testid="whole-house"
      size="sm"
      enter="field"
      onClose={close}
      footEnd={
        <>
          <Button onClick={close}>Zrušit</Button>
          <Button kind="primary" testid="whole-house-ok" disabled={!ok} onClick={run}>
            {text.ok}
          </Button>
        </>
      }
    >
      <div class="fields">
        {turn && (
          <Field
            label="Úhel (°, kladný proti směru hodin)"
            testid="whole-house-angle"
            value={angle}
            first
            onSet={setAngle}
          />
        )}
        <Field label={text.x} testid="whole-house-x" value={x} first={!turn} onSet={setX} />
        <Field label={text.y} testid="whole-house-y" value={y} onSet={setY} />
      </div>
      {turn && (
        <Button testid="whole-house-origin" onClick={() => (setX('0'), setY('0'))}>
          Otáčet kolem počátku 0; 0
        </Button>
      )}
      <p class="muted">
        Všechna podlaží i se skrytými a zamčenými prvky, řezy, pohledy a kótami. Terén, pozemky a natočení
        projektu zůstanou.
      </p>
    </Dialog>
  );
}

export function WholeHouseDialog({ s }: { s: Session }) {
  useSession(s);
  const mode = wholeHouse(s);
  return mode ? <WholeHouse key={mode} s={s} mode={mode} /> : null;
}
