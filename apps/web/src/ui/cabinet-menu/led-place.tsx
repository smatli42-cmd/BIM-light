// Kam LED pásek vede (průchod nábytkem 2026-12-27): v ruce volba jen přihrádka / celá deska a tlačítko pro celou skříň,
// u hotového pásku výběr přihrádky.
import {
  bayAxes,
  bayIndex,
  bayMiddle,
  boardBays,
  fittingSide,
  type Board,
  type Cabinet,
  type CabinetFitting,
  type FittingJob,
} from '@bim-light/core';
import { setJobDraft } from '../../session/board-job-draft.ts';
import { patchPlaceTool, setPlaceTool } from '../../session/item-place-tool.ts';
import type { Session } from '../../session/session.ts';
import { Select } from '../cabinet-panel/fields.tsx';
import { allSpaces, ledSpaces } from './led-spaces.ts';
import { Act, Section, Tabs } from './parts.tsx';

const WHERE = [
  ['bay', 'Jen přihrádka'],
  ['whole', 'Celá deska'],
] as const;

export function LedJobFields({ s, c, job }: { s: Session; c: Cabinet; job: FittingJob }) {
  if (!c.corpus) return null;
  const set = (whole: boolean) => {
    setJobDraft(s, 'led', { whole });
    patchPlaceTool(s, c.id, { job: { ...job, whole } });
  };
  const all = () => {
    setPlaceTool(s, c.id, null);
    ledSpaces(s, c, allSpaces(c));
  };
  return (
    <div class="cm-job" data-testid="cm-job">
      <Section title="Kam pásek vede">
        <Tabs
          testid="cm-led-where"
          label="Kam pásek vede"
          value={job.whole ? 'whole' : 'bay'}
          items={WHERE}
          on={(v) => set(v === 'whole')}
        />
        <Act testid="cm-led-all" full run={all}>
          Do všech přihrádek
        </Act>
      </Section>
    </div>
  );
}

const NAMES = { x: 'zleva', z: 'zdola' } as const;

/** Celá deska, nebo jedna z přihrádek podél ní; deska z jediné přihrádky volbu nemá. */
export function LedBay(p: {
  c: Cabinet;
  f: CabinetFitting;
  b: Board;
  testid: string;
  upd: (v: Record<string, unknown>) => void;
}) {
  const { c, f, b, testid, upd } = p;
  const side = fittingSide(c, b, f) ?? 'bottom';
  const rows = bayAxes(b)
    .map((axis) => ({ axis, bays: boardBays(c, b, side, axis) }))
    .filter(({ bays }) => bays.length > 1);
  if (!rows.length) return null;
  return (
    <div class="cp-row2 cm-popis">
      {rows.map(({ axis, bays }) => {
        const at = f[axis];
        return (
          <Select
            key={axis}
            label={`Přihrádka ${NAMES[axis]}`}
            testid={`${testid}-${axis}`}
            value={at === undefined ? '' : String(bayIndex(bays, at))}
            items={[
              ['', 'celá deska'] as const,
              ...bays.map((x, i) => [String(i), `${i + 1}. (${Math.round(x[1] - x[0])} mm)`] as const),
            ]}
            on={(v) => {
              const bay = bays[Number(v)];
              upd({ [axis]: v && bay ? bayMiddle(bay) : null });
            }}
          />
        );
      })}
    </div>
  );
}
