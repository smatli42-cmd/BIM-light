// Nastavit nohu nebo lub stolu (připomínka uživatele 2026-12-26 / nohy 2): nahoře volba Všechny / Jen tahle, profil
// obrázkem, mezery ke krajům desky, natočení, materiál, přidat další a vrátit automatickou. Každé pole je
// cabinet.setTableLeg.
import {
  barGaps,
  barKeyOf,
  gapAxis,
  hasLegs,
  insetSideOf,
  isAddedBar,
  legShapeOf,
  pickedProfilePart,
  TABLE_INSET,
  type BarGap,
  type CabinetProfilePart,
  type TableBar,
  type TableParams,
} from '@bim-light/core';
import { pickedBoardsOf } from '../../../session/cabinet-board.ts';
import { legScopeOf, setLegScope } from '../../../session/cabinet-leg-tool.ts';
import { Num } from '../../cabinet-panel/fields.tsx';
import type { MenuCtx } from '../ctx.ts';
import { MatRow } from '../material.tsx';
import { Act, Fns, Note, Section, Tabs } from '../parts.tsx';
import { LegParts, LegSlant } from './leg-shape.tsx';
import { BarProfiles } from './table-profiles.tsx';

interface Bar {
  readonly x: MenuCtx;
  readonly t: TableParams;
  readonly part: CabinetProfilePart;
  readonly key: string;
  readonly leg: boolean;
  readonly all: boolean;
  readonly set: (p: Record<string, unknown>) => void;
}

/** Vybraná noha nebo lub; null = vybrané je něco jiného. */
function barOf(x: MenuCtx): Bar | null {
  const { s, c } = x;
  const part = pickedProfilePart(c, pickedBoardsOf(c.id)[0] ?? '');
  const key = barKeyOf(part?.gen);
  if (!part || !key || !c.table || !hasLegs(c)) return null;
  const all = legScopeOf(c.id) === 'vsechny';
  const set = (p: Record<string, unknown>) =>
    s.run('cabinet.setTableLeg', { cabinetId: c.id, partId: part.id, ...(all && { all }), ...p });
  return { x, t: c.table, part, key, leg: key.startsWith('leg:'), all, set };
}

const SIDES = {
  x: { low: 'Od levého konce', high: 'Od pravého konce' },
  y: { low: 'Od předního boku', high: 'Od zadního boku' },
} as const;

/** Mezera jedné nohy k bližšímu kraji; změna posune její osu. */
const Gap = ({ b, g }: { b: Bar; g: BarGap }) => (
  <Num
    label={SIDES[g.axis][g.from]}
    testid={`cm-leg-gap-${g.axis}`}
    of={b.part.id}
    value={g.value}
    on={(v) => b.set({ all: false, ...gapAxis(g, v) })}
  />
);

/** Společné odsazení všech nohou od konců a od boků; kulatá deska má jen kraj. */
function Insets({ b }: { b: Bar }) {
  const { t, set } = b;
  const round = t.shape === 'round';
  return (
    <>
      <Num
        label={round ? 'Od kraje desky' : 'Od konců'}
        testid="cm-leg-inset"
        of={b.x.c.id}
        value={t.inset ?? TABLE_INSET}
        on={(inset) => set({ inset })}
      />
      {!round && (
        <Num
          label="Od boků"
          testid="cm-leg-inset-side"
          of={b.x.c.id}
          value={insetSideOf(t)}
          on={(insetSide) => set({ insetSide })}
        />
      )}
    </>
  );
}

function Place({ b }: { b: Bar }) {
  const { x, part, leg, all, set } = b;
  // Uprostřed desky má noha mezeru k oběma krajům: stačí jedno pole.
  const gaps = barGaps(x.s.model, x.c, part).filter((g, i, l) => l.findIndex((q) => q.axis === g.axis) === i);
  const roll = part.roll ?? 0;
  return (
    <Section title="Poloha">
      <div class="cp-row3">
        {leg && all ? <Insets b={b} /> : gaps.map((g) => <Gap key={g.axis} b={b} g={g} />)}
        <Num
          label="Natočení"
          testid="cm-leg-roll"
          of={part.id}
          unit="°"
          value={roll}
          on={(v) => set({ roll: v })}
        />
      </div>
      <div class="cm-tlac">
        <Act testid="cm-leg-turn" run={() => set({ roll: (roll + 90) % 180 })}>
          Otočit profil
        </Act>
      </div>
      {!leg && !gaps.length && <Note>Obvodový lub jde s nohama: posuňte nohy.</Note>}
    </Section>
  );
}

/** Zámek nebo vlastní úprava, kterou jde vrátit do pravidla. */
function changed({ x, t, part, key, leg, all }: Bar): boolean {
  const mine = (k: string) => (all ? k.startsWith(leg ? 'leg:' : 'rail:') : k === key);
  const shaped = (b: TableBar) => [b.profileId, b.roll, b.tilt, b.tip, b.typeId].some((v) => v !== undefined);
  const own = t.bars?.some((b) => mine(b.key) && (!isAddedBar(t, b.key) || shaped(b)));
  const parts = all ? (x.c.profileParts ?? []) : [part];
  const touched = parts.some((p) => mine(barKeyOf(p.gen) ?? '') && (p.locked || p.materialId));
  const common =
    all &&
    (leg ? (t.legRoll ?? t.legTilt ?? t.legTip ?? t.legTypeId) : (t.railProfileId ?? t.railRoll)) !==
      undefined;
  return !!own || touched || common;
}

const NAMES = {
  leg: [
    ['vsechny', 'Všechny nohy'],
    ['jen', 'Jen tahle'],
  ],
  rail: [
    ['vsechny', 'Všechny luby'],
    ['jen', 'Jen tenhle'],
  ],
} as const;

export function LegPage({ x }: { x: MenuCtx }) {
  const b = barOf(x);
  if (!b) return null;
  const { s, c } = x;
  const shape = legShapeOf(s.model, b.t, b.key, b.part.profileId);
  const own = { x, of: b.part.id, shape, set: b.set };
  return (
    <>
      <Tabs
        testid="cm-leg-scope"
        label="Pro koho úprava platí"
        value={legScopeOf(c.id)}
        items={NAMES[b.leg ? 'leg' : 'rail']}
        on={(v) => setLegScope(s, c.id, v)}
      />
      <BarProfiles s={s} now={shape.typeId && b.leg ? null : b.part.profileId} on={(p) => b.set({ ...p })} />
      {b.leg && <LegSlant {...own} />}
      <Place b={b} />
      {b.leg && <LegParts {...own} />}
      {b.part.locked && (
        <Note>
          Ručně upravená a zamčená: drží svůj tvar i při změně stolu. Odemkne ji Vrátit automatickou.
        </Note>
      )}
      <div class="cm-dnes">
        <MatRow
          m={s.model}
          label={b.leg ? 'Noha' : 'Lub'}
          note={b.part.materialId ? '' : 'jako podnož'}
          testid="cm-leg-mat"
          value={b.part.materialId ?? c.roles.base?.materialId ?? null}
          on={(materialId) => b.set({ materialId })}
        />
      </div>
      {changed(b) && (
        <div class="cm-tlac">
          <Act testid="cm-leg-auto" run={() => b.set({ auto: true })}>
            {b.all ? 'Vrátit všechny automatické' : 'Vrátit automatickou'}
          </Act>
        </div>
      )}
      <Fns x={x} title="Přidat" ids={['nohaPl', 'lubPl', 'lubPod']} />
    </>
  );
}
