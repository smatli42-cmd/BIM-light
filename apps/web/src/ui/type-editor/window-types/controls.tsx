// Pole sekcí typu okna: číslo z tabulky fields.ts, dlaždice a zaškrtávátko se zápisem do windowType.update.
import type { WindowType } from '@bim-light/core';
import { NumField } from '../../field-picture/NumField.tsx';
import { Row } from '../../field-picture/parts.tsx';
import type { Session } from '../../../session/session.ts';
import { Tiles } from '../shell/inputs.tsx';
import { fieldName, labelOf, numDef, viewOf, type NumId, type Patch } from './fields.ts';

/** Co sekce potřebují: uložený typ a zápis změny. */
export interface TypeCtx {
  readonly s: Session;
  readonly t: WindowType;
  readonly set: (patch: Patch) => void;
  /** Hodnota právě psaná do kóty v náhledu – pole vpravo se mění zároveň. */
  readonly typed: (id: NumId) => number | undefined;
  /** Kóta právě přepisovaná v náhledu (velikosti dílů členění nejsou v tabulce polí). */
  readonly dim: { readonly id: string; readonly v: number } | null;
}

export function NumBox({ c, id }: { c: TypeCtx; id: NumId }) {
  const f = numDef(id);
  return (
    <NumField
      testid={fieldName(id)}
      value={c.typed(id) ?? f.get(c.t)}
      unit={f.unit ?? 'mm'}
      onSet={(v) => c.set(f.patch(v, c.t))}
    />
  );
}

export function Num({ c, id }: { c: TypeCtx; id: NumId }) {
  return (
    <Row label={labelOf(id, c.t)} k={numDef(id).k} v={viewOf(id, c.t)}>
      <NumBox c={c} id={id} />
    </Row>
  );
}

/** Horní míra zateplení: prázdné pole = stejná jako na stranách (`own` = vlastní hodnota typu). */
export function TopNum({
  c,
  id,
  own,
}: {
  c: TypeCtx;
  id: 'overlapTop' | 'insRevealTop';
  own: number | undefined;
}) {
  const f = numDef(id);
  const typed = c.typed(id);
  const [clear] = Object.keys(f.patch(0, c.t));
  return (
    <Row label={labelOf(id, c.t)} k={f.k} v={viewOf(id, c.t)}>
      <NumField
        testid={fieldName(id)}
        value={typed ?? f.get(c.t)}
        onSet={(v) => c.set(f.patch(v, c.t))}
        empty={{
          text: 'jako strany',
          words: true,
          on: own === undefined && typed === undefined,
          onClear: () => c.set({ [clear as string]: null }),
        }}
      />
    </Row>
  );
}

/** Dlaždice s názvy z options.ts; `draw` = obrázek volby, `patch` = zápis. */
export function Choice<T extends string>(p: {
  c: TypeCtx;
  id: string;
  label: string;
  k: string;
  v: string;
  cols: number;
  options: readonly (readonly [T, string])[];
  value: T;
  draw: (v: T) => string;
  patch: (v: T) => Patch;
}) {
  return (
    <Tiles
      label={p.label}
      testid={`tf-${p.id}`}
      k={p.k}
      v={p.v}
      cols={p.cols}
      items={p.options.map(([v, name]) => [v, name, p.draw(v)] as const)}
      value={p.value}
      onPick={(v) => p.c.set(p.patch(v as T))}
    />
  );
}
