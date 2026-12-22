// Číselná pole sekcí trámu a zábradlí z tabulky FieldDef (ctx.ts).
import { NumField } from '../../field-picture/NumField.tsx';
import { Row } from '../../field-picture/parts.tsx';
import type { MemberCtx } from './ctx.ts';

export function NumBox({ c, id }: { c: MemberCtx; id: string }) {
  const d = c.defs.find((x) => x.id === id);
  if (!d) return null;
  return (
    <NumField
      key={`${c.id}-${id}`}
      testid={id}
      value={c.typed(id) ?? d.value}
      unit={d.unit ?? 'mm'}
      onSet={(v) => void c.s.run(d.command, d.params(v))}
    />
  );
}

/** Řádek s číslem; pole, které typ nemá, se neukáže. */
export function Num({ c, id }: { c: MemberCtx; id: string }) {
  const d = c.defs.find((x) => x.id === id);
  if (!d) return null;
  return (
    <Row label={d.label} k={d.k} v={d.v}>
      <NumBox c={c} id={id} />
    </Row>
  );
}
