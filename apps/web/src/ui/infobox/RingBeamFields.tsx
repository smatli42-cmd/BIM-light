// Věnec na zdi v sekci Vlastnosti (docs/navrh-podkrovi-detaily.md 5): zaškrtnout, výška, materiál; pod tím spočítaná
// poloha, délka a objem. Zápis příkazem wall.setRingBeam.
import { ringLevel, wallQuantities, wallSection, type Wall } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { NumberInput } from '../NumberInput.tsx';
import { common, MIXED, MixedOption, Tick } from '../kit/mixed.tsx';

const AUTO = '';
const num = (v: number, digits: number) => v.toFixed(digits).replace('.', ',');

/** Kde věnec jedné zdi vyšel a kolik ho je. */
function Result({ s, wall }: { s: Session; wall: Wall }) {
  const r = ringLevel(s.model, wall);
  const q = r && wallQuantities(s.model, wall, 0).layers.find((l) => l.part === 'ring');
  if (!r || !q) return null;
  return (
    <p class="muted" data-testid="ring-result">
      Od {Math.round(r.bottom)} do {Math.round(r.top)} mm nad ±0 · {num(q.ring?.length ?? 0, 2)} m ·{' '}
      {num(q.volume, 2)} m³
    </p>
  );
}

export function RingBeamFields({ s, walls }: { s: Session; walls: Wall[] }) {
  const able = walls.filter((w) => wallSection(s.model, w).layers.some((l) => l.layer.function === 'core'));
  if (!able.length) return null;
  const set = (list: readonly Wall[], p: Record<string, unknown>) =>
    s.run('wall.setRingBeam', { wallIds: list.map((w) => w.id), ...p });
  const own = able.filter((w) => w.ringBeam);
  const materialId = common(own, (w) => w.ringBeam?.materialId ?? AUTO);
  return (
    <div data-testid="wall-ring">
      <label
        class="check"
        title="Železobetonový pás v nosné vrstvě na vršku zdi; pod pozednicí končí jejím spodkem"
      >
        <Tick testid="ring-on" checked={common(able, (w) => !!w.ringBeam)} on={(on) => set(able, { on })} />
        Věnec
      </label>
      {own.length > 0 && (
        <>
          <label>
            Výška věnce (mm)
            <NumberInput
              testid="ring-height"
              value={common(own, (w) => w.ringBeam?.height ?? 0)}
              onSet={(height) => set(own, { height })}
            />
          </label>
          <label>
            Materiál věnce
            <select
              data-testid="ring-material"
              value={materialId ?? MIXED}
              onChange={(e) => set(own, { materialId: e.currentTarget.value || null })}
            >
              <MixedOption on={materialId === undefined} />
              <option value={AUTO}>železobeton</option>
              {Object.values(s.model.materials).map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>
          {walls.length === 1 && own[0] && <Result s={s} wall={own[0]} />}
        </>
      )}
    </div>
  );
}
