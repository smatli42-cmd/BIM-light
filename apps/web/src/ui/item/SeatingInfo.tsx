// Osazení předmětu do nábytku v info boxu (základ 19, uživatel 2026-12-22): na desku / zapuštěné / pod desku jako
// dlaždice s řezem, první sekce vybraného předmětu a hned pod šablonou v nástroji Předmět. Ukáže se jen předmětu,
// který jde zapustit; míra nad deskou jen u zapuštěného. U vloženého kusu jde změnit celý typ, nebo jen tento kus.
import {
  aboveFixed,
  faceOf,
  fullParams,
  maxAbove,
  resolveSeating,
  SEATING_NAMES,
  seatingClashes,
  typeTemplate,
  type Item,
  type ItemParams,
  type ItemTemplate,
  type ItemType,
  type Seating,
  type SeatingKind,
} from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { Section } from '../infobox/Section.tsx';
import { Num } from '../stair/StairFields.tsx';
import { SeatedPreview } from './SeatedPreview.tsx';

interface FieldsProps {
  t: ItemTemplate;
  params: ItemParams;
  value: Seating | undefined;
  testid: string;
  on: (s: Seating) => void;
}

/** Volby jako dlaždice: řez předmětem a deskou, pod ním celý název. */
function SeatingTiles(p: FieldsProps & { kinds: readonly SeatingKind[]; now: Seating }) {
  return (
    <div class="seat-tiles" role="group" aria-label="Osazení do desky" data-testid={p.testid}>
      {p.kinds.map((kind) => (
        <button
          key={kind}
          type="button"
          class="seat-tile"
          aria-pressed={p.now.kind === kind}
          data-testid={`${p.testid}-${kind}`}
          onClick={() => p.now.kind !== kind && p.on({ kind })}
        >
          <SeatedPreview t={p.t} params={p.params} value={p.now.kind === kind ? p.now : { kind }} tile />
          <span>{SEATING_NAMES[kind]}</span>
        </button>
      ))}
    </div>
  );
}

export function SeatingFields(p: FieldsProps) {
  const now = resolveSeating(p.t, p.value, p.params);
  const kinds = p.t.seating?.kinds ?? [];
  const fixed = aboveFixed(p.t, p.params);
  // Jediná možnost bez míry (průchodka, blok zásuvek): není co volit.
  if (!now || (kinds.length < 2 && fixed)) return null;
  return (
    <>
      {kinds.length > 1 && <SeatingTiles {...p} kinds={kinds} now={now} />}
      {now.kind === 'recessed' && !fixed && (
        <div title={`Kolik mm okraje zůstane nad deskou: 0 = do roviny, nejvíc ${maxAbove(p.t, p.params)}`}>
          <Num
            label="Nad deskou (mm)"
            testid={`${p.testid}-above`}
            value={now.above ?? 0}
            on={(above) => p.on({ kind: 'recessed', above })}
          />
        </div>
      )}
    </>
  );
}

/** Pro koho změna platí: všechny kusy typu, nebo po stisku tlačítka jen tento kus (dostane vlastní typ). */
function SeatingScope(p: { type: ItemType; count: number; only: boolean; on: (only: boolean) => void }) {
  if (p.count < 2)
    return (
      <p class="muted" data-testid="item-seating-scope">
        Typ {p.type.mark} má jen tento kus.
      </p>
    );
  return (
    <div class="seat-scope">
      <p class="muted" data-testid="item-seating-scope">
        {p.only
          ? `Vyber osazení: změní se jen tento kus a dostane vlastní typ. Ostatní kusy ${p.type.mark} zůstanou.`
          : `Změna platí pro všechny kusy typu ${p.type.mark} (${p.count} ks).`}
      </p>
      <button
        type="button"
        class="btn btn-sm seat-only"
        aria-pressed={p.only}
        data-testid="item-seating-only"
        title="Další změna osazení platí jen pro vybraný kus"
        onClick={() => p.on(!p.only)}
      >
        Jen tento kus
      </button>
    </div>
  );
}

/** Sekce Osazení do desky vybraného kusu; předmět, který zapustit nejde, ji nemá. */
export function SeatingSection({ s, type, it }: { s: Session; type: ItemType; it: Item }) {
  const [only, setOnly] = useState(false);
  const t = typeTemplate(s.model, type);
  if (!resolveSeating(t, type.seating, type.params)) return null;
  const count = Object.values(s.model.items).filter((x) => x.typeId === type.id).length;
  const alone = only && count > 1;
  const fixed = t.seating && t.seating.kinds.length < 2 && aboveFixed(t, type.params);
  const change = (seating: Seating) => {
    const r = alone
      ? s.run('item.update', { itemId: it.id, seating })
      : s.run('itemType.update', { typeId: type.id, seating });
    if (r.ok) setOnly(false);
  };
  return (
    <Section
      title="Osazení do desky"
      testid="item-seating-section"
      info="Jak předmět sedí v pracovní desce nebo dílci skříně. Otvor v desce se spočítá z jeho tvaru."
    >
      <SeatedPreview
        t={t}
        params={fullParams(t, type.params)}
        value={type.seating}
        testid="item-type-preview"
      />
      <SeatingFields t={t} params={type.params} value={type.seating} testid="item-seating" on={change} />
      {!fixed && <SeatingScope type={type} count={count} only={alone} on={setOnly} />}
      {faceOf(it)?.side !== 'top' && (
        <p class="muted" data-testid="item-seating-free">
          Předmět teď neleží na desce. Osazení se projeví, až ho na ni přesuneš.
        </p>
      )}
      {seatingClashes(s.model, { itemId: it.id }).map((c) => (
        <p key={c.cabinetId} class="ib-warn" data-testid="item-seating-clash">
          {c.message}
        </p>
      ))}
    </Section>
  );
}
