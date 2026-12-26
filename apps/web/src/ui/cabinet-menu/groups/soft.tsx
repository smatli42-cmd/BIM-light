// Čalounění (maketa menu nábytku 3.5): nahoře volba obrázkem Celá deska / Panel. Celá deska = vzor na desku, na kterou se klikne,
// Panel = kus s vlastní mírou, který se umístí myší kamkoli.
import type { Id } from '@bim-light/core';
import { jobDraft, refreshed, setJobDraft, softJob } from '../../../session/board-job-draft.ts';
import { openMenuPage } from '../../../session/cabinet-menu.ts';
import {
  draftFace,
  panelDraft,
  patchPlaceTool,
  placeToolOf,
  setDraftFace,
  setPanelDraft,
} from '../../../session/item-place-tool.ts';
import { Num } from '../../cabinet-panel/fields.tsx';
import { HolderFields } from '../../item-place/HolderFields.tsx';
import { MaterialRow } from '../../item-place/MaterialRow.tsx';
import { PATTERNS, tileOf, type PatternTile } from '../../item-place/patterns.ts';
import { draftPanel, PANEL, takePanel } from '../../item-place/take.ts';
import { GROUPS } from '../catalog.ts';
import type { MenuCtx } from '../ctx.ts';
import { FN } from '../fn-texts.ts';
import { ownPatterns } from '../own-parts.ts';
import { Act, Fn, Fns, Grid, Note, Section } from '../parts.tsx';
import { PatternGrid } from '../set-item-look.tsx';
import { ClickLater } from './on-board.tsx';
import { OwnTiles } from './own-tiles.tsx';

const [PATTERN, WHAT, REST] = GROUPS.calouneni.parts;
const Rest = ({ x }: { x: MenuCtx }) => <Fns x={x} title={REST?.[0] ?? ''} ids={REST?.[1] ?? []} />;

/** Pěna, odsazení a potah nového čalounění; hotové se mění v Nastavit. */
function NewSoft({ x: { s, c } }: { x: MenuCtx }) {
  const d = jobDraft(s, 'soft');
  const set = (p: Partial<typeof d>) => {
    setJobDraft(s, 'soft', p);
    const job = placeToolOf(c.id)?.job;
    if (job?.kind === 'soft') patchPlaceTool(s, c.id, { job: refreshed(s, job) });
  };
  return (
    <Section title="Tloušťka a potah">
      <div class="cp-row3">
        <Num
          label="Pěna"
          testid="cm-soft-thickness"
          value={d.thickness}
          on={(v) => v >= 10 && set({ thickness: v })}
        />
        <Num
          label="Odsazení od hran"
          testid="cm-soft-inset"
          value={d.inset}
          on={(v) => v >= 0 && set({ inset: v })}
        />
      </div>
      <div class="cm-pod">
        <MaterialRow
          s={s}
          testid="cm-soft-fabric"
          label="Potah"
          value={d.fabric}
          on={(fabric) => set({ fabric })}
        />
      </div>
      <Note>Vzor jde na sedák, opěrák, dvířka, bok i záda.</Note>
    </Section>
  );
}

function Whole({ x }: { x: MenuCtx }) {
  return (
    <>
      <ClickLater x={x} text="Vyberte vzor a pak klikněte v kresbě na desku, dvířka nebo sedák." />
      <Fns x={x} title="Vzor – pak ukažte plochu" ids={PATTERN?.[1] ?? []} />
      <OwnTiles
        {...{ x, testid: 'cm-soft', title: 'Vlastní vzory', ai: 'Vlastní vzor od AI' }}
        list={ownPatterns(x.s.model)}
        job={softJob}
      />
      <NewSoft x={x} />
      <Rest x={x} />
    </>
  );
}

const SIZES = [
  ['width', 'Šířka'],
  ['height', 'Výška'],
  ['thickness', 'Tloušťka'],
] as const;
const LOOK = [
  ['corner', 'Zaoblení rohů', 20],
  ['edge', 'Zaoblení hran', 15],
  ['pitch', 'Rozteč vzoru', 150],
] as const;

/** Nový panel: míry, vzor a potah; dlaždice vzoru ho vezme do ruky. `rest` = i ostatní dlaždice skupiny a díl od AI. */
export function OwnPanel({ x, rest }: { x: MenuCtx; rest?: boolean }) {
  const { s, c } = x;
  const d = panelDraft(s);
  const hold = placeToolOf(c.id);
  const inHand = hold?.template === PANEL && !hold.pose;
  const face = inHand ? hold.face : draftFace(s, c.id);
  const take = () => !inHand && takePanel(s, c, face);
  const pattern = tileOf(d.params['pattern']);
  const pickPattern = (id: PatternTile) => {
    draftPanel(s, c, { pattern: PATTERNS[id] });
    take();
  };
  const field = (key: string, label: string, first = 0) => (
    <Num
      key={key}
      label={label}
      testid={`cm-panel-${key}`}
      value={Number(d.params[key] ?? first)}
      on={(v) => draftPanel(s, c, { [key]: v })}
    />
  );
  const fabric = (id: Id) => {
    const materials = { ...d.materials, fabric: id };
    setPanelDraft(s, { materials });
    if (inHand) patchPlaceTool(s, c.id, { materials });
  };
  return (
    <>
      <HolderFields
        {...{ s, c, face, mouse: true }}
        on={(f) => {
          setDraftFace(s, c.id, f);
          if (inHand) patchPlaceTool(s, c.id, { face: f });
          else takePanel(s, c, f);
        }}
      />
      <Section title="Míry panelu">
        <div class="cp-row3">{SIZES.map(([k, l]) => field(k, l))}</div>
      </Section>
      <Section title={`Vzor: ${FN[pattern].name.replace('\u00ad', '').toLowerCase()}`}>
        <PatternGrid value={pattern} on={pickPattern} />
        <div class="cp-row3 cm-pod">{LOOK.map(([k, l, first]) => field(k, l, first))}</div>
      </Section>
      {rest && <Rest x={x} />}
      <MaterialRow s={s} testid="cm-panel-fabric" label="Potah" value={d.materials?.['fabric']} on={fabric} />
      {rest && (
        <div class="cm-tlac">
          <Act testid="cm-panel-ai" run={() => openMenuPage(s, c, 'novyDil', 'pridat')}>
            Jiný tvar panelu od AI
          </Act>
        </div>
      )}
    </>
  );
}

export function Soft({ x }: { x: MenuCtx }) {
  return (
    <>
      <Section title={WHAT?.[0]}>
        <Grid kind="c2">
          {(WHAT?.[1] ?? []).map((id) => (
            <Fn key={id} x={x} id={id} />
          ))}
        </Grid>
      </Section>
      {panelDraft(x.s).whole ? <Whole x={x} /> : <OwnPanel x={x} rest />}
    </>
  );
}
