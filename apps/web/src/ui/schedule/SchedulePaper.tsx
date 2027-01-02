// Výkaz se stylem v okně výkazu: totéž co na výkrese, na bílém papíře. Výkaz bez stylu zůstává tabulkou okna.
import { schedulePreview, type ScheduleDef } from '@bim-light/core';
import { useMemo } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { PaperCanvas } from '../table-look/PaperCanvas.tsx';
import { paperBox } from '../table-look/TablePaper.tsx';

/** Nejmenší šířka papíru (mm): krátká tabulka se neroztáhne přes celé okno. */
const PAPER_W = 200;

export function SchedulePaper({ s, def }: { s: Session; def: ScheduleDef }) {
  const m = s.model;
  const view = useMemo(() => schedulePreview(m, def.id), [m, def.id]);
  if (!view) return null;
  const box = paperBox(view, PAPER_W);
  return (
    <div class="schedule-scroll schedule-paper" data-testid="schedule-paper" role="img" aria-label={def.name}>
      <div class="tl-paper" style={{ '--tl-paper-w': box.w }}>
        <PaperCanvas drawing={view.drawing} pens={m.display.penTable} box={box} />
      </div>
    </div>
  );
}
