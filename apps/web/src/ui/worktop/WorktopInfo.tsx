// Pracovní deska v info boxu (E4e): označení, název, tloušťka, přesahy, spoje a materiál; obrys a výška se
// počítají ze skříněk (jen ke čtení). Každé pole = jeden příkaz worktop.update (jeden krok Zpět).
import { worktopGeometry, type Worktop } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Txt } from '../cabinet/fields.tsx';
import { WorktopCutouts } from '../cutout/CutoutList.tsx';
import { Section } from '../infobox/Section.tsx';
import { MaterialPicker } from '../materials/MaterialPicker.tsx';
import { Num } from '../stair/StairFields.tsx';
import { WorktopJunctions } from './WorktopJunctions.tsx';
import { WorktopMenu } from './WorktopMenu.tsx';
import { WorktopEditLink, worktopInEditor } from './WorktopEditLink.tsx';
import { flag } from '../../flags.ts';

const SIDES = [
  ['front', 'Přesah vpředu'],
  ['back', 'Přesah vzadu'],
  ['left', 'Přesah vlevo'],
  ['right', 'Přesah vpravo'],
] as const;

/** Spoje jako text „900; 2400“ (mm od levého konce). */
const jointsText = (w: Worktop) => w.joints.join('; ');
const parseJoints = (v: string) =>
  v
    .split(/[;,\s]+/)
    .map((x) => Number(x.replace(',', '.')))
    .filter((x) => Number.isFinite(x) && x > 0);

/** Výška a kusy desky (ke čtení – počítá se ze skříněk). */
function Summary({ s, w }: { s: Session; w: Worktop }) {
  const g = worktopGeometry(s.model, w);
  if (!g) return null;
  const base = s.model.storeys[w.storeyId]?.elevation ?? 0;
  return (
    <p class="hint" data-testid="worktop-summary">
      Horní líc {Math.round(g.z1 - base)} mm nad podlahou · skříněk {w.cabinetIds.length} · kusy:{' '}
      {g.pieces.map((p) => `${p.length} × ${p.width}`).join(', ')}
    </p>
  );
}

function WorktopFields({ s, w }: { s: Session; w: Worktop }) {
  const update = (p: Record<string, unknown>) => s.run('worktop.update', { worktopId: w.id, ...p });
  return (
    <Section
      title={`${w.mark} – ${w.name}`}
      info="Obrys a výška se berou ze skříněk pod deskou; posun skříňky posune desku."
    >
      <Txt label="Označení" testid="worktop-mark" value={w.mark} on={(v) => update({ mark: v })} />
      <Txt label="Název" testid="worktop-name" value={w.name} on={(v) => update({ name: v })} />
      <Num
        label="Tloušťka"
        testid="worktop-thickness"
        value={w.thickness}
        on={(v) => update({ thickness: v })}
      />
      {SIDES.map(([k, label]) => (
        <Num
          key={k}
          label={label}
          testid={`worktop-overhang-${k}`}
          value={w.overhang[k]}
          on={(v) => update({ overhang: { [k]: v } })}
        />
      ))}
      <Txt
        label="Spoje (mm od levého konce)"
        testid="worktop-joints"
        value={jointsText(w)}
        on={(v) => update({ joints: parseJoints(v) })}
      />
      <WorktopJunctions s={s} w={w} />
      <label>
        Materiál
        <MaterialPicker
          s={s}
          testid="worktop-material"
          value={w.materialId ?? ''}
          empty="bez materiálu"
          label="materiál pracovní desky"
          onPick={(id) => update({ materialId: id || null })}
        />
      </label>
      <WorktopCutouts s={s} w={w} />
      <Summary s={s} w={w} />
    </Section>
  );
}

export function SelectedWorktopsInfo({ s, worktops }: { s: Session; worktops: readonly Worktop[] }) {
  return (
    <>
      {worktops.map((w) =>
        worktopInEditor() ? (
          <WorktopEditLink key={w.id} s={s} w={w} />
        ) : flag('menu-skupiny') ? (
          <WorktopMenu key={w.id} s={s} w={w} />
        ) : (
          <WorktopFields key={w.id} s={s} w={w} />
        ),
      )}
    </>
  );
}
