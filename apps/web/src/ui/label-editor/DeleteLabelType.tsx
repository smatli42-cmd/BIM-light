// Smazání používaného typu popisky (maketa P14): popisky dostanou jiný typ, uživatel vybere který.
import {
  defaultLabelType,
  defaultSpotsOf,
  homeSpot,
  LABEL_TARGET_DEFS,
  labelTypesFor,
  labelTypeUsage,
  type LabelType,
} from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { Button } from '../kit/Button.tsx';
import { Dialog } from '../kit/Dialog.tsx';
import { openLabelType, setLabelUi } from './state.ts';
import { inViews, labelsCount, usedCount } from './texts.ts';
import { TypePick } from './TypePick.tsx';

/** Náhrada, kterou okno nabídne: výchozí typ, u mazaného výchozího první jiný. */
function firstReplacement(s: Session, type: LabelType): LabelType | undefined {
  const def = defaultLabelType(s.model.display, homeSpot(s.model.display, type));
  return def.id !== type.id ? def : labelTypesFor(s.model.display, type.target).find((t) => t.id !== type.id);
}

/** Smaže nepoužitý typ rovnou (jde vrátit Zpět), používaný až po výběru náhrady. */
export function askDeleteType(s: Session, type: LabelType) {
  if (usedCount(labelTypeUsage(s.model, type.id))) return setLabelUi(s, { deleting: type.id });
  const next = firstReplacement(s, type);
  if (s.run('labelType.delete', { typeId: type.id }).ok) openLabelType(s, next?.id);
}

export function DeleteLabelType({ s, type }: { s: Session; type: LabelType }) {
  const [to, setTo] = useState(() => firstReplacement(s, type));
  const use = labelTypeUsage(s.model, type.id);
  const { plural: genitive } = LABEL_TARGET_DEFS[type.target];
  const close = () => setLabelUi(s, { deleting: null });
  if (!to) return null;
  const isDefault = defaultSpotsOf(s.model.display, to).length > 0;
  const n = usedCount(use);
  const count = labelsCount(n);
  return (
    <Dialog
      size="sm"
      class="le-delete"
      title={`Smazat typ ${type.name}?`}
      testid="label-type-delete-dialog"
      onClose={close}
      footEnd={
        <>
          <Button testid="label-type-delete-cancel" onClick={close}>
            Zrušit
          </Button>
          <Button
            kind="danger"
            testid="label-type-delete-ok"
            onClick={() => {
              const r = s.run('labelType.delete', { typeId: type.id, replaceWith: to.id });
              close();
              if (r.ok) openLabelType(s, to.id);
            }}
          >
            Smazat typ
          </Button>
        </>
      }
    >
      <p>
        Typ {n >= 2 && n <= 4 ? 'používají' : 'používá'} <b>{count}</b> {genitive}
        {use.count ? ` ${inViews(use.places.length)}` : ', teď skryté'}. {n === 1 ? 'Dostane' : 'Dostanou'}{' '}
        jiný typ:
      </p>
      <TypePick
        s={s}
        value={to}
        sub={isDefault ? `výchozí typ ${genitive}` : `typ popisky ${genitive}`}
        without={type.id}
        testid="label-type-replace"
        on={setTo}
      />
      <p class="le-hint">Popisky zůstanou na svém místě. Krok jde vrátit přes Zpět.</p>
    </Dialog>
  );
}
