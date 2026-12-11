// Úvodní formulář nového typu v editoru (připomínka uživatele 2026-12-11 / 3: „hned nahoře tlačítko
// vytvořit nový typ“): editor se otevře s formulářem základních parametrů, změna se hned ukáže v pohledech,
// Vytvořit formulář zavře (jeden krok Zpět), Zrušit typ zahodí. Obecné – zatím ho používá editor skříně,
// časem ho převezmou ostatní editory typů (stěny, desky, okna…).
import { parseNumber } from '@bim-light/core';
import type { ComponentChildren } from 'preact';

export function IntroNumber(p: {
  label: string;
  testid: string;
  value: number;
  on: (v: number) => void;
  off?: boolean;
}) {
  return (
    <label>
      {p.label}
      <input
        data-testid={p.testid}
        disabled={p.off}
        defaultValue={String(p.value)}
        onChange={(e) => {
          const v = parseNumber(e.currentTarget.value);
          if (Number.isFinite(v)) p.on(v);
        }}
      />
    </label>
  );
}

export function IntroCheck(p: { label: string; testid: string; on: boolean; set: (v: boolean) => void }) {
  return (
    <label class="check">
      <input
        type="checkbox"
        data-testid={p.testid}
        checked={p.on}
        onChange={(e) => p.set(e.currentTarget.checked)}
      />
      {p.label}
    </label>
  );
}

export function TypeIntro(p: {
  title: string;
  note: string;
  testid: string;
  onCreate: () => void;
  onCancel: () => void;
  children: ComponentChildren;
}) {
  return (
    <div class="type-intro" data-testid={p.testid}>
      <h3>{p.title}</h3>
      <p class="muted">{p.note}</p>
      <div class="fields">{p.children}</div>
      <div class="dialog-buttons">
        <button data-testid={`${p.testid}-create`} class="primary" onClick={p.onCreate}>
          Vytvořit
        </button>
        <button data-testid={`${p.testid}-cancel`} onClick={p.onCancel}>
          Zrušit
        </button>
      </div>
    </div>
  );
}
