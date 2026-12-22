import { labelTypesOf } from '@bim-light/core';
import type { Session } from '../../session/session.ts';

/** Hodnota s.typeEditor pro záložku Popisky bez vybraného typu. */
export const LABELS_TAB = '#popisky';

/** Patří id do záložky Popisky? */
export const isLabelTab = (s: Session, id: string): boolean =>
  id === LABELS_TAB || !!labelTypesOf(s.model.display)[id];
