// Okno Vzhled výkazu (docs/STAV-styly-tabulek.md, schválená maketa): vlevo styl, čáry, rozměry a podrobnosti, vpravo
// lišta vybrané části a tabulka na papíře. Nahoře přepínač výkazů, Zpět a Znovu.
import type { ScheduleDef } from '@bim-light/core';
import { canRedo, canUndo } from '../../session/history.ts';
import { useRef } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { closeTableLook, openTableLook, tableLookOf } from '../../session/table-look-dialog.ts';
import { Button } from '../kit/Button.tsx';
import { Dialog } from '../kit/Dialog.tsx';
import { useHistoryKeys } from '../kit/use-history-keys.ts';
import { useUndoScope } from '../kit/use-undo-scope.ts';
import { useSession } from '../use-session.ts';
import { FontSection } from './FontSection.tsx';
import { LinesSection } from './LinesSection.tsx';
import { PartBar } from './PartBar.tsx';
import { ColumnSection, NoColumn, SizeSection } from './SizeSections.tsx';
import { StyleSection } from './StyleSection.tsx';
import { TablePaper } from './TablePaper.tsx';
import { useLook } from './use-look.ts';

/** Kolik výkazů se vejde do hlavičky jako tlačítka; víc = výběr ze seznamu. */
const TABS = 4;

function Tabs({ s, id }: { s: Session; id: string }) {
  const all = Object.values(s.model.schedules).sort((a, b) =>
    a.name.localeCompare(b.name, 'cs', { numeric: true }),
  );
  if (all.length > TABS)
    return (
      <select
        aria-label="Tabulka"
        data-testid="table-look-schedule"
        value={id}
        onChange={(e) => openTableLook(s, e.currentTarget.value)}
      >
        {all.map((d) => (
          <option key={d.id} value={d.id}>
            {d.name}
          </option>
        ))}
      </select>
    );
  return (
    <span class="tl-inline" role="group" aria-label="Tabulka">
      {all.map((d) => (
        <button
          key={d.id}
          type="button"
          class="btn btn-sm tl-toggle tl-tab"
          aria-pressed={d.id === id}
          title={d.name}
          data-testid={`table-look-schedule-${d.id}`}
          onClick={() => openTableLook(s, d.id)}
        >
          {d.name}
        </button>
      ))}
    </span>
  );
}

const Head = ({ s, def }: { s: Session; def: ScheduleDef }) => (
  <>
    <Tabs s={s} id={def.id} />
    <span class="tl-inline tl-history">
      <Button
        small
        testid="table-look-undo"
        title="Ctrl+Z"
        disabled={!canUndo(s)}
        onClick={() => void s.undo()}
      >
        Zpět
      </Button>
      <Button
        small
        testid="table-look-redo"
        title="Ctrl+Y"
        disabled={!canRedo(s)}
        onClick={() => void s.redo()}
      >
        Znovu
      </Button>
    </span>
  </>
);

/** `esc` = co udělá Esc dřív, než okno zavře (false = nic). */
type Esc = { current: () => boolean };

function Body({ s, id, esc }: { s: Session; id: string; esc: Esc }) {
  const l = useLook(s, id);
  esc.current = l.clear;
  const places = l.view?.places;
  const column = places?.columns.find((c) => c.key === l.pick.col);
  return (
    <div class="tl-main">
      <aside class="tl-side" data-testid="table-look-side">
        <StyleSection l={l} />
        <LinesSection l={l} />
        {places && <SizeSection l={l} places={places} />}
        {column && <ColumnSection l={l} column={column} />}
        {places && !column && <NoColumn />}
        <FontSection l={l} />
      </aside>
      <div class="tl-stage">
        <PartBar l={l} />
        {l.view && <TablePaper l={l} view={l.view} />}
      </div>
    </div>
  );
}

export function TableLookDialog({ s }: { s: Session }) {
  useSession(s);
  const esc = useRef<() => boolean>(() => false);
  const id = tableLookOf(s);
  const def = id ? s.model.schedules[id] : undefined;
  useUndoScope(s, 'table-look', !!def);
  useHistoryKeys(s, !!def, true);
  if (!def) return null;
  return (
    <Dialog
      title="Vzhled výkazu"
      size="lg"
      class="table-look"
      testid="table-look"
      closeTestid="table-look-close"
      note={<Head s={s} def={def} />}
      onEscape={() => esc.current()}
      onClose={() => closeTableLook(s)}
    >
      <Body key={def.id} s={s} id={def.id} esc={esc} />
    </Dialog>
  );
}
