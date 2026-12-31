// Typ elektro značky v kartě u výběru typu: kopie (vlastní typ projektu), u vlastního typu název, popis do legendy,
// výchozí výška a smazání. Typ z knihovny se nemění, jen kopíruje. Příkazy electroType.duplicate / update / delete.
import { uniqueName, withElectroType, type ElectroType, type Id } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Button } from '../kit/Button.tsx';
import { Chevron } from '../kit/Chevron.tsx';
import { DeleteUsed } from '../kit/DeleteUsed.tsx';
import { Input } from '../kit/Input.tsx';
import { Popover } from '../kit/Popover.tsx';
import { NumberInput } from '../NumberInput.tsx';

/** Kdo typ používá (takový smazat nejde); prázdné = nikdo. */
function usedBy(s: Session, id: Id): string {
  const n = Object.values(s.model.electroElements).filter((e) => e.typeId === id).length;
  const items = Object.values(s.model.itemTypes).filter((t) => t.electroTypeId === id);
  return [n && `prvky ve výkresu: ${n}`, ...items.map((t) => `předmět ${t.name}`)].filter(Boolean).join(', ');
}

function OwnType({ s, t }: { s: Session; t: ElectroType }) {
  const update = (p: object) => s.run('electroType.update', { typeId: t.id, ...p });
  const used = usedBy(s, t.id);
  return (
    <>
      <label class="field-row">
        <span>Název</span>
        <Input
          data-testid="electro-type-name"
          value={t.name}
          onChange={(e) => update({ name: e.currentTarget.value })}
        />
      </label>
      <label class="field-row">
        <span>Popis do legendy</span>
        <Input
          data-testid="electro-type-description"
          value={t.description}
          onChange={(e) => update({ description: e.currentTarget.value })}
        />
      </label>
      {t.defaultHeight !== null && (
        <label class="field-row">
          <span>Výchozí výška</span>
          <NumberInput
            testid="electro-type-height"
            value={t.defaultHeight}
            onSet={(defaultHeight) => update({ defaultHeight })}
          />
          <span class="muted">mm</span>
        </label>
      )}
      {used ? (
        <p class="muted" data-testid="electro-type-used">
          Změna platí pro všechny značky typu. Smazat jde až nepoužitý typ ({used}).
        </p>
      ) : (
        <DeleteUsed
          what={`typ ${t.name}`}
          note={null}
          testid="electro-type-delete"
          onDelete={() => s.run('electroType.delete', { typeId: t.id })}
        />
      )}
    </>
  );
}

export function ElectroTypeCard(p: {
  s: Session;
  typeId: Id;
  /** Popisek kopie a co se s ní stane (přiřadit vybranému prvku, zvolit pro nové). */
  copyLabel: string;
  onCopy: (copy: () => Id | null) => void;
}) {
  const { s } = p;
  const t = withElectroType(s.model, p.typeId).electroTypes[p.typeId];
  if (!t) return null;
  const copy = () => {
    const taken = Object.values(s.model.electroTypes).map((x) => x.name);
    const r = s.run('electroType.duplicate', { typeId: t.id, name: uniqueName(taken, `${t.name} (kopie)`) });
    return r.ok ? (r.created[0] ?? null) : null;
  };
  return (
    <div class="btn-row">
      <Popover
        card
        class="btn btn-sm"
        testid="electro-type-card"
        panelClass="limits-card"
        button={
          <>
            Upravit typ <Chevron />
          </>
        }
      >
        {() => (
          <>
            <h5>
              {t.name} <small>{t.source ? 'typ z knihovny' : 'vlastní typ'}</small>
            </h5>
            {t.source ? (
              <p class="muted">Typ z knihovny zůstává stejný. Udělej si kopii a tu uprav.</p>
            ) : (
              <OwnType key={t.id} s={s} t={t} />
            )}
            <Button small testid="electro-type-copy" onClick={() => p.onCopy(copy)}>
              {p.copyLabel}
            </Button>
          </>
        )}
      </Popover>
    </div>
  );
}
