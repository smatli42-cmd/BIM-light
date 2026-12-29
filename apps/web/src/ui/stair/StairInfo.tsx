// Schodiště v info boxu (katalog-schodiste 47, Ardit info box Schodiště): u nástroje výchozí nastavení
// nových prvků s Kontrolou ČSN pro výšku podlaží, u vybraného schodiště Instance / Typ s kontrolou skutečného
// schodiště (i podchodné výšky). Hodnoty jdou do příkazů stair.update / stairType.update (Undo).
import { STAIR_SHAPES, STAIR_SHAPE_NAMES, type Stair } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { paramLimits } from '../../session/param-limits.ts';
import { oneStep } from '../../session/history.ts';
import { stairDefaults } from '../../session/stair-defaults.ts';
import type { Session } from '../../session/session.ts';
import { InstanceTypeTabs, Section } from '../infobox/Section.tsx';
import { selectIds } from '../../session/groups.ts';
import { ChecksSection } from './StairChecks.tsx';
import { InstanceSections, Num, OptNum, Pick, Seg, type InstanceValues } from './StairFields.tsx';
import { StairTypeHeader, StairTypeSections } from './StairTypeFields.tsx';
import { StairTypeQuick, StairWallPick } from './StairQuick.tsx';
import { StairSupportsSection } from './StairSupportsFields.tsx';
import { StairCorners, StairTurns } from './StairCorners.tsx';
import { StairDivisionSection } from './StairDivisionSection.tsx';
import { StairStepSection } from './StairStepSection.tsx';
import { StairSymbolSection } from './StairSymbolSection.tsx';
import { StairDrawingSection } from './StairDrawingSection.tsx';
import { StairMarkSection } from './StairMarkSection.tsx';
import { checksOf, storeyRise, toolChecks } from './tool-checks.ts';
import { common } from '../kit/mixed.tsx';

const METHODS = [
  ['line', 'Výstupní čárou'],
  ['preset', 'Předvolba tvaru'],
] as const;
const TURN = [
  ['left', 'doleva'],
  ['right', 'doprava'],
] as const;

/** Nástroj Schodiště: výchozí nastavení nových schodišť. */
export function NewStairInfo({ s }: { s: Session }) {
  const d = stairDefaults(s);
  const set = (k: string, v: unknown) => {
    Object.assign(d, { [k]: v });
    s.changed();
  };
  const t = s.model.stairTypes[d.typeId] ?? Object.values(s.model.stairTypes)[0];
  const c = toolChecks(s);
  const shape = d.method === 'preset' ? d.shape : null;
  const preset = (k: string) => paramLimits(s, 'stair.createPreset', k);
  return (
    <div data-testid="stair-new">
      <Section title="Tvar schodiště" testid="stair-shape">
        <Seg testid="stair-method" value={d.method} items={METHODS} on={(v) => set('method', v)} />
        {d.method === 'preset' && (
          <>
            <Pick
              label="Tvar"
              testid="stair-preset"
              value={d.shape}
              items={STAIR_SHAPES.map((x) => [x, STAIR_SHAPE_NAMES[x]] as const)}
              on={(v) => set('shape', v)}
            />
            {!d.shape.startsWith('straight') && (
              <Pick
                label="Otočení"
                testid="stair-turn"
                value={d.turn}
                items={TURN}
                on={(v) => set('turn', v)}
              />
            )}
            {d.shape === 'spiral' && (
              <OptNum
                label="Středový úhel (°)"
                testid="stair-sweep"
                rule={preset('sweep')}
                value={d.sweep}
                placeholder="ze stupňů"
                on={(v) => set('sweep', v)}
              />
            )}
            {d.shape === 'curved' && (
              <>
                <Num
                  label="Vnitřní poloměr"
                  testid="stair-radius"
                  rule={preset('radius')}
                  value={d.radius}
                  on={(v) => set('radius', v)}
                />
                <OptNum
                  label="Středový úhel (°)"
                  testid="stair-sweep"
                  rule={preset('sweep')}
                  value={d.sweep}
                  placeholder="ze stupňů"
                  on={(v) => set('sweep', v)}
                />
              </>
            )}
          </>
        )}
        {(!shape || shape.startsWith('U')) && (
          <Num
            label="Zrcadlo (U)"
            testid="stair-gap"
            value={d.gap}
            rule={preset('gap')}
            on={(v) => set('gap', v)}
          />
        )}
      </Section>
      <InstanceSections
        v={d as InstanceValues}
        set={set}
        storeyHeight={storeyRise(s)}
        shape={shape}
        tid="stair-new"
        limits={(k) => paramLimits(s, 'stair.create', k)}
      />
      <Section title="Typ schodiště">
        <StairTypeHeader s={s} t={t} pick={(id) => set('typeId', id)} />
      </Section>
      <StairTypeSections s={s} t={t} />
      <ChecksSection
        checks={c.checks}
        extra={c.label && <p data-testid="stair-new-label">Stupně: {c.label}</p>}
      />
    </div>
  );
}

/** Společné hodnoty vybraných schodišť (zalomení = první lom, výška null = do podlaží nad). */
function valuesOf(stairs: readonly Stair[]): InstanceValues {
  const bent = stairs.filter((x) => x.corners.length);
  return {
    lineAt: common(stairs, (x) => x.lineAt),
    corner: bent.length ? common(bent, (x) => x.corners[0]) : 'landing',
    winderMethod: common(bent.length ? bent : stairs, (x) => x.winderMethod),
    width: common(stairs, (x) => x.width),
    baseOffset: common(stairs, (x) => x.height.baseOffset),
    height: common(stairs, ({ height: { top } }) => (top.kind === 'height' ? top.value : null)),
    railings: common(stairs, (x) => x.railings),
  };
}

/** Změna platí všem vybraným schodištím, jedním krokem Zpět. */
export const stairSetter = (s: Session, stairs: readonly Stair[]) => (k: string, v: unknown) =>
  oneStep(s, 'Upravit schodiště', () => {
    for (const x of stairs) {
      const p = k === 'corner' ? { corners: x.corners.map(() => v) } : { [k]: v };
      s.run('stair.update', { stairId: x.id, ...p });
    }
  });

/** Víc schodišť: lomy a stěna pro vetknutí patří jen prvnímu, proto stojí až pod větou, která to říká. */
function FirstOnly({ s, st }: { s: Session; st: Stair }) {
  const corners = st.corners.length > 1;
  if (!corners && s.model.stairTypes[st.typeId]?.structure !== 'cantilever') return null;
  return (
    <Section title="Lomy a vetknutí">
      {corners && <StairCorners s={s} st={st} />}
      <StairWallPick s={s} st={st} />
    </Section>
  );
}

/** Vybraná schodiště (první z výběru): Instance / Typ. */
export function SelectedStairInfo({ s, stairs }: { s: Session; stairs: readonly Stair[] }) {
  const [tab, setTab] = useState<'instance' | 'type'>('instance');
  const st = stairs[0];
  if (!st) return null;
  const t = s.model.stairTypes[st.typeId];
  const c = checksOf(s.model, st);
  const set = stairSetter(s, stairs);
  const one = stairs.length === 1;
  return (
    <div data-testid="stair-selected">
      <h2>Schodiště{stairs.length > 1 ? ` (${stairs.length})` : ''}</h2>
      <InstanceTypeTabs value={tab} onPick={setTab} />
      {tab === 'instance' ? (
        <>
          <StairTypeQuick s={s} stairs={stairs} pick={(id) => set('typeId', id)} />
          <InstanceSections
            limits={(k) => paramLimits(s, 'stair.update', k)}
            v={valuesOf(stairs)}
            set={set}
            storeyHeight={storeyRise(s, st)}
            tid="stair-sel"
            straight={stairs.every((x) => !x.corners.length)}
            corners={one && st.corners.length > 1 && <StairCorners s={s} st={st} />}
            winding={stairs.some((x) => x.corners.includes('winders'))}
            zones={st.footprintFrom === 'zones'}
            turns={one && <StairTurns s={s} st={st} />}
            winders={st.footprint.some((z) => z.kind === 'flight' && z.left.length > 2)}
          />
          {!one && (
            <p class="muted" data-testid="stair-first-only">
              Dělení, stupně, sloupky a popisy níže patří jen prvnímu vybranému schodišti.
            </p>
          )}
          {!one && <FirstOnly s={s} st={st} />}
          <StairDivisionSection s={s} st={st} />
          <StairStepSection s={s} st={st} />
          <StairSupportsSection s={s} st={st} />
          <StairSymbolSection s={s} />
          <StairMarkSection s={s} st={st} />
          <StairDrawingSection s={s} st={st} />
          <button
            data-testid="stair-delete"
            onClick={() => s.run('stair.delete', { stairIds: stairs.map((x) => x.id) })}
          >
            Smazat <kbd>Del</kbd>
          </button>
        </>
      ) : (
        <>
          <Section title="Typ schodiště (IfcStairType)">
            <StairTypeHeader s={s} t={t} pick={(id) => set('typeId', id)} />
          </Section>
          <StairTypeSections s={s} t={t} />
        </>
      )}
      {/* Kontrola ČSN na konci (připomínka uživatele 2026-12-02: „kontrolu ČSN dolů“). */}
      <ChecksSection
        checks={c.checks}
        extra={c.label && <p data-testid="stair-label">Stupně: {c.label}</p>}
        run={(command, args) => s.run(command, args)}
        pick={(ids) => (selectIds(s, ids), s.changed())}
      />
    </div>
  );
}
