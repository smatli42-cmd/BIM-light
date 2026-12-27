// Poloha a směr řezu v řádku pod nadpisem velkého řezu editoru nábytku (připomínka uživatele 2026-12-27): číslo od levého boku
// a tlačítko, které pohled otočí. Totéž jde tahem značky v čele a v půdorysu a klikem na její šipku.
import { cabinetBox, editorCutOf, type Cabinet } from '@bim-light/core';
import { cutCabinet, flipCut } from '../../session/cabinet-cut.ts';
import type { Session } from '../../session/session.ts';
import { Button } from '../kit/Button.tsx';
import { Input } from '../kit/Input.tsx';

export function CutControls({ s, c }: { s: Session; c: Cabinet }) {
  return (
    <div class="cut-controls">
      <Button
        small
        testid="cab-cut-flip"
        title="Řez se podívá na opačnou stranu"
        onClick={() => flipCut(s, c)}
      >
        Otočit směr
      </Button>
      <label title="Prázdné = vybranou přihrádkou. Řez jde také táhnout za značku v čele a v půdorysu.">
        Poloha od levého boku
        <Input
          type="number"
          min={1}
          max={Math.floor(cabinetBox(c).dx) - 1}
          empty
          data-testid="cab-cut-at"
          value={Math.round(editorCutOf(cutCabinet(c)))}
          onChange={(e) => {
            const t = e.currentTarget.value.trim();
            s.run('cabinet.setEditorCut', { cabinetId: c.id, at: t === '' ? null : Number(t) });
          }}
        />
        mm
      </label>
    </div>
  );
}
