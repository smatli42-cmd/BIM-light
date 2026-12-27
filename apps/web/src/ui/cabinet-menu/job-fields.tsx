// Míry úkonu v ruce pod kartou nástroje (docs/maketa-menu-nabytku.md 3.4–3.6, etapa 3): deska a strana výběrem místo
// myši a rozměr výřezu, háčků, lišty, zrcadla, poličky nebo podpěry. Další úkon si je pamatuje.
import { hostKey, type BoardJob, type Cabinet, type Face } from '@bim-light/core';
import {
  draftKeyOf,
  jobDraft,
  refreshed,
  setJobDraft,
  type DraftKey,
} from '../../session/board-job-draft.ts';
import { patchPlaceTool, placeToolOf } from '../../session/item-place-tool.ts';
import type { Session } from '../../session/session.ts';
import { Num, Select } from '../cabinet-panel/fields.tsx';
import { boardIdOf, boardOptions, faceOfBoard, sideOptions } from '../item-place/face-names.ts';
import { GraphicJobFields } from './graphic-job.tsx';
import { LedJobFields } from './led-place.tsx';
import { Section, Tabs } from './parts.tsx';
import { jobFits } from './targets-job.ts';
import '../../styles/cabinet-menu-boards.css';

type Field = readonly [key: string, label: string, unit?: string];
const FIELDS: Readonly<Record<Exclude<DraftKey, 'soft' | 'led'>, readonly Field[]>> = {
  hook: [
    ['count', 'Počet', ''],
    ['spacing', 'Rozteč'],
  ],
  hangerRail: [['length', 'Délka']],
  mirror: [
    ['width', 'Šířka'],
    ['height', 'Výška'],
  ],
  shelf: [['depth', 'Hloubka']],
  support: [
    ['depth', 'Hloubka'],
    ['height', 'Výška'],
  ],
  cutout: [
    ['width', 'Šířka'],
    ['depth', 'Výška'],
    ['radius', 'Zaoblení'],
  ],
};
const ROUND: readonly Field[] = [['width', 'Průměr']];
const SHAPES = [
  ['rect', 'Obdélník'],
  ['circle', 'Kruh'],
] as const;

/** Hotová řada, která se přesouvá, má svoje míry; ostatní úkony míry posledního. */
const movingOf = (job: BoardJob) => (job.kind === 'fitting' && job.moving ? job : null);

/** Úkon v ruce převezme změněnou míru hned. */
function change(s: Session, c: Cabinet, job: BoardJob, k: DraftKey, p: object) {
  const own = movingOf(job);
  if (own) return patchPlaceTool(s, c.id, { job: { ...own, ...p } });
  setJobDraft(s, k, p);
  patchPlaceTool(s, c.id, { job: refreshed(s, job) });
}

function Sizes({ s, c, job }: { s: Session; c: Cabinet; job: BoardJob }) {
  const k = draftKeyOf(job);
  if (!k || k === 'soft' || k === 'led') return null;
  const d = (movingOf(job) ?? jobDraft(s, k)) as unknown as Readonly<Record<string, number>>;
  const round = job.kind === 'cutout' && job.shape === 'circle';
  return (
    <Section title={job.kind === 'cutout' ? 'Tvar a míry' : 'Míry'}>
      {job.kind === 'cutout' && (
        <Tabs
          testid="cm-job-shape"
          label="Tvar výřezu"
          value={job.shape}
          items={SHAPES}
          on={(shape) => change(s, c, job, k, { shape })}
        />
      )}
      <div class="cp-row3">
        {(round ? ROUND : FIELDS[k]).map(([key, label, unit]) => (
          <Num
            key={key}
            label={label}
            testid={`cm-job-${key}`}
            value={d[key] ?? 0}
            {...(unit !== undefined && { unit })}
            on={(v) => v >= (key === 'radius' ? 0 : 1) && change(s, c, job, k, { [key]: v })}
          />
        ))}
      </div>
    </Section>
  );
}

const BY_MOUSE = ['', 'ukážu myší'] as const;

/** Deska a strana výběrem: deska se pak v kresbě rozvine čelem. */
function OnBoard({ s, c, job, face }: { s: Session; c: Cabinet; job: BoardJob; face: Face | null }) {
  const fits = new Set(c.boards.filter((b) => jobFits(job, b)).map((b) => b.id));
  const on = (f: Face | null) => patchPlaceTool(s, c.id, { face: f });
  const pick = (id: string) => {
    const b = c.boards.find((x) => x.id === id);
    on(b ? faceOfBoard(c, b) : null);
  };
  return (
    <Section title="Na čem drží">
      <div class="cp-row2">
        <Select
          label="Deska"
          testid="cm-job-board"
          value={face ? boardIdOf(face.host) : ''}
          items={[BY_MOUSE, ...boardOptions(s.model, c, c.id).filter(([id]) => fits.has(id))]}
          on={pick}
        />
        {face && (
          <Select
            key={hostKey(face.host)}
            label="Strana"
            testid="cm-job-side"
            value={face.side}
            items={sideOptions(s.model, face)}
            on={(side) => on({ host: face.host, side: side as Face['side'] })}
          />
        )}
      </div>
    </Section>
  );
}

/** Co jde u úkonu v ruce nastavit; bez úkonu nic. */
export function JobFields({ x: { s, c } }: { x: { readonly s: Session; readonly c: Cabinet } }) {
  const t = placeToolOf(c.id);
  if (!t?.job) return null;
  const { job } = t;
  if (job.kind === 'fitting' && job.fitting === 'led') return <LedJobFields s={s} c={c} job={job} />;
  const aimed = job.kind !== 'support' && !(job.kind === 'fitting' && !draftKeyOf(job));
  return (
    <div class="cm-job" data-testid="cm-job">
      {aimed && <OnBoard s={s} c={c} job={t.job} face={t.face} />}
      {job.kind === 'graphic' ? <GraphicJobFields s={s} c={c} job={job} /> : <Sizes s={s} c={c} job={job} />}
    </div>
  );
}
