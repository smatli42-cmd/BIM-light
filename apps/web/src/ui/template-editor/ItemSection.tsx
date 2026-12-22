// Sekce Předmět: název šablony, značka kusů, funkce, kam se kus dá uložit a jak sedí v desce (itemTemplate.rename a setInfo).
import {
  FUNCTION_RULES,
  ITEM_FUNCTIONS,
  partMountOf,
  type CustomTemplate,
  type ItemMountKind,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Labeled, Pick, Row, TextInput } from './inputs.tsx';
import { PurposeFields } from './PurposeFields.tsx';
import { SeatingFields } from './SeatingFields.tsx';

const MOUNTS: readonly (readonly [ItemMountKind, string])[] = [
  ['free', 'volně na podlahu'],
  ['faceTop', 'na plochu (deska, police)'],
  ['slot', 'do přihrádky skříně'],
];
/** Další uložení ukáže panel jen u šablony, která je už má (zásuvka na bok). */
const RARE: readonly (readonly [ItemMountKind, string])[] = [
  ['faceBottom', 'zespodu na desku'],
  ['faceSide', 'na bok dílce'],
];

const cap = (x: string) => `${x.charAt(0).toUpperCase()}${x.slice(1)}`;

/** Kam se kus dá uložit; aspoň jedna možnost musí zůstat. */
function Mounts({ s, t }: { s: Session; t: CustomTemplate }) {
  const mounts = t.mounts ?? ['free'];
  const toggle = (k: ItemMountKind, on: boolean) => {
    const next = on ? [...mounts, k] : mounts.filter((x) => x !== k);
    if (next.length) s.run('itemTemplate.setInfo', { id: t.id, mounts: next });
    else s.toast('Kus musí jít uložit aspoň jedním způsobem.', 'bad');
    s.changed();
  };
  return (
    <>
      <span class="tpl-fl">Kam se dá uložit</span>
      {[...MOUNTS, ...RARE.filter(([k]) => mounts.includes(k))].map(([k, name]) => (
        <label key={k} class="tpl-chk">
          <input
            type="checkbox"
            data-testid={`tpl-mount-${k}`}
            checked={mounts.includes(k)}
            onChange={(e) => toggle(k, e.currentTarget.checked)}
          />
          {name}
        </label>
      ))}
    </>
  );
}

export function ItemSection({ s, t }: { s: Session; t: CustomTemplate }) {
  const set = (patch: Record<string, unknown>) => s.run('itemTemplate.setInfo', { id: t.id, ...patch });
  return (
    <>
      <Labeled label="Název">
        <TextInput
          value={t.name}
          testid="tpl-name"
          label="Název šablony"
          on={(name) => name && s.run('itemTemplate.rename', { id: t.id, name })}
        />
      </Labeled>
      <Row label="Značka kusů">
        <TextInput
          value={t.markPrefix}
          testid="tpl-mark"
          label="Značka kusů"
          on={(markPrefix) => markPrefix && set({ markPrefix })}
        />
      </Row>
      {!partMountOf(t) && (
        <Row label="Funkce">
          <Pick
            value={t.function ?? 'furniture'}
            testid="tpl-function"
            label="Funkce"
            items={ITEM_FUNCTIONS.map((f) => [f, cap(FUNCTION_RULES[f].label)])}
            on={(v) => set({ function: v })}
          />
        </Row>
      )}
      <PurposeFields s={s} t={t} />
      {!partMountOf(t) && (
        <>
          <Mounts s={s} t={t} />
          <SeatingFields s={s} t={t} />
        </>
      )}
    </>
  );
}
