// Položka kresby, kterou kreslí typ popisky (okna, dveře): název výchozího typu a odkaz do editoru popisek
// (docs/navrh-editor-popisek.md 5.2). Styl popisku jen zapíná, obsah a vzhled má typ.
import { defaultLabelType, LABEL_SPOTS, type LabelSpot } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Button } from '../kit/Button.tsx';
import { editLabelType } from '../label-editor/state.ts';
import { closeDisplaySettings } from './state.ts';

const SPOTS: readonly string[] = Object.values(LABEL_SPOTS).flat();

export function LabelTypeLink({ s, item }: { s: Session; item: string }) {
  if (!SPOTS.includes(item)) return null;
  const type = defaultLabelType(s.model.display, item as LabelSpot);
  return (
    <div class="dim-row" data-testid="ds-label-type">
      <span>
        Typ popisky <b>{type.name}</b>{' '}
      </span>
      <Button
        kind="link"
        testid="ds-label-edit"
        onClick={() => {
          // Editor typů by zůstal pod tímto oknem.
          closeDisplaySettings(s);
          editLabelType(s, type, null);
        }}
      >
        Upravit typ…
      </Button>
    </div>
  );
}
