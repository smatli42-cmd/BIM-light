// Info box kaslíku na trám (docs/navrh-rovny-podhled.md): rozměr podle trámu nebo ručně, odsazení po stranách, obložení,
// čela a konce. Každá změna je příkaz beamBox.update, stejně jako u AI.
import {
  boxIssues,
  BOX_BOARDS,
  BOX_WIDTH,
  MAX_BOX_GAP,
  solvedBox,
  type BeamBoxFace,
  type BoxSolved,
} from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { NumberInput } from '../NumberInput.tsx';
import type { NumberRule } from '../kit/typed-number.ts';
import { mm, Row, Select } from '../infobox/beam-fields.tsx';
import { Section } from '../infobox/Section.tsx';

type Set = (p: Record<string, unknown>) => void;
type Part = { s: Session; list: readonly BoxSolved[]; set: Set };

/** Společná hodnota; undefined = vybrané kaslíky se liší. */
const same = <T,>(xs: readonly T[]): T | undefined => (xs.every((x) => x === xs[0]) ? xs[0] : undefined);
const tenth = (v: number) => Math.round(v * 10) / 10;

/** Číslo, které program počítá sám, dokud ho uživatel nepřepíše; ruční jde jedním klikem vrátit. */
function AutoNumber(p: {
  label: string;
  testid: string;
  value: number | undefined;
  manual: boolean;
  auto: string;
  rule?: NumberRule;
  on: (v: number | 'auto') => void;
}) {
  return (
    <>
      <label>
        {p.label}
        <NumberInput testid={p.testid} value={p.value} rule={p.rule} onSet={p.on} />
      </label>
      {p.manual ? (
        <div class="ib-row">
          <span class="muted">zadáno ručně</span>
          <button class="ib-small" data-testid={`${p.testid}-auto`} onClick={() => p.on('auto')}>
            Vrátit {p.auto}
          </button>
        </div>
      ) : (
        <Row label="" value={p.auto} testid={`${p.testid}-from`} />
      )}
    </>
  );
}

function Size({ s, list, set }: Part) {
  const base = (b: BoxSolved) => s.model.storeys[b.box.storeyId]?.elevation ?? 0;
  const beams = list.every((b) => b.box.host.kind === 'beams');
  const under = same(list.map((b) => (b.hull.z0 === null ? null : tenth(b.hull.z0 - b.bottom))));
  return (
    <Section
      title="Rozměr"
      info="Šířka a dno se počítají z trámu, mezery a obložení. Přepsaná hodnota zůstane i po posunu trámu."
    >
      {beams ? (
        <AutoNumber
          label="Šířka (mm)"
          testid="beambox-width"
          value={same(list.map((b) => tenth(b.width)))}
          manual={list.some((b) => b.box.width !== undefined)}
          auto="podle trámu"
          rule={BOX_WIDTH}
          on={(width) => set({ width })}
        />
      ) : (
        <label>
          Šířka (mm)
          <NumberInput
            testid="beambox-width"
            value={same(list.map((b) => tenth(b.width)))}
            rule={BOX_WIDTH}
            onSet={(width) => set({ width })}
          />
        </label>
      )}
      <AutoNumber
        label="Dno nad podlahou (mm)"
        testid="beambox-bottom"
        value={same(list.map((b) => tenth(b.bottom - base(b))))}
        manual={list.some((b) => b.box.bottom !== undefined)}
        auto={beams ? 'podle trámu' : 'podle hloubky'}
        on={(bottom) => set({ bottom })}
      />
      {typeof under === 'number' && (
        <Row label="Dno pod trámem" value={`${mm(under)} mm`} testid="beambox-under" />
      )}
      <Row
        label="Délka"
        value={`${mm(list.reduce((a, b) => a + b.spans.reduce((x, p) => x + p.s1 - p.s0, 0), 0))} mm`}
        testid="beambox-length"
      />
    </Section>
  );
}

const GAPS = [
  ['left', 'gapLeft', 'Vlevo'],
  ['right', 'gapRight', 'Vpravo'],
  ['bottom', 'gapBottom', 'Dole'],
] as const;

/** Odsazení od trámu: jedno číslo pro všechny strany, dokud je uživatel nerozdělí. */
function Gaps({ list, set }: Part) {
  const equal = list.every(({ box: { gaps: g } }) => g.left === g.right && g.left === g.bottom);
  const [split, setSplit] = useState(false);
  const rule = { min: 0, max: MAX_BOX_GAP };
  if (!list.every((b) => b.box.host.kind === 'beams')) return null;
  return (
    <Section
      title="Odsazení od trámu"
      info="Mezera mezi trámem a obložením. Vlevo a vpravo je ve směru osy trámu."
    >
      {equal && !split ? (
        <label>
          Všechny strany (mm)
          <NumberInput
            testid="beambox-gap"
            value={same(list.map((b) => b.box.gaps.left))}
            rule={rule}
            onSet={(gap) => set({ gap })}
          />
        </label>
      ) : (
        GAPS.map(([key, field, label]) => (
          <label key={key}>
            {label} (mm)
            <NumberInput
              testid={`beambox-gap-${key}`}
              value={same(list.map((b) => b.box.gaps[key]))}
              rule={rule}
              onSet={(v) => set({ [field]: v })}
            />
          </label>
        ))
      )}
      {equal && (
        <button class="ib-small" data-testid="beambox-gap-split" onClick={() => setSplit(!split)}>
          {split ? 'Všechny strany stejně' : 'Každá strana zvlášť'}
        </button>
      )}
    </Section>
  );
}

const VAPOUR: [string, string][] = [
  ['auto', 'podle podhledu'],
  ['yes', 'ano'],
  ['no', 'ne'],
];

function Cladding({ s, list, set }: Part) {
  const types: [string, string][] = Object.values(s.model.ceilingTypes).map((t) => [
    t.id,
    `${t.mark} · ${t.name}`,
  ]);
  const boards = list.map((b) => b.layers.filter((l) => l.kind === 'board'));
  const count = same(boards.map((b) => b.length));
  const thickness = same(boards.map((b) => b[0]?.thickness ?? 0));
  const own = list.some((b) => b.box.boards);
  const put = (p: { count?: number; thickness?: number }) =>
    set({ boards: { count: count || 1, thickness: thickness || 12.5, ...p } });
  const vapour = same(list.map(({ box: b }) => (b.vapour === undefined ? 'auto' : b.vapour ? 'yes' : 'no')));
  return (
    <Section title="Obložení">
      <Select
        label="Skladba"
        testid="beambox-type"
        value={same(list.map((b) => b.box.typeId ?? 'auto')) ?? ''}
        options={[['auto', 'podle sousedního podhledu'], ...types]}
        on={(typeId) => typeId && set({ typeId })}
      />
      <label>
        Počet desek
        <NumberInput
          testid="beambox-boards"
          value={count}
          rule={{ min: 1, max: BOX_BOARDS.count, whole: true }}
          onSet={(v) => put({ count: v })}
        />
      </label>
      <label>
        Tloušťka desky (mm)
        <NumberInput
          testid="beambox-board"
          value={thickness}
          rule={{ min: BOX_BOARDS.min, max: BOX_BOARDS.max }}
          onSet={(v) => put({ thickness: v })}
        />
      </label>
      {own && (
        <button class="ib-small" data-testid="beambox-boards-auto" onClick={() => set({ boards: 'auto' })}>
          Desky podle skladby
        </button>
      )}
      <Select
        label="Parozábrana"
        testid="beambox-vapour"
        value={vapour ?? ''}
        options={VAPOUR}
        on={(v) => v && set({ vapour: v === 'auto' ? 'auto' : v === 'yes' })}
      />
    </Section>
  );
}

const FACES: [BeamBoxFace, string][] = [
  ['auto', 'podle podhledu'],
  ['yes', 'ano'],
  ['no', 'ne'],
];

function Ends({ list, set }: Part) {
  const face = (key: 'left' | 'right', label: string) => (
    <Select
      label={label}
      testid={`beambox-face-${key}`}
      value={same(list.map((b) => b.box.faces[key])) ?? ''}
      options={FACES}
      on={(v) => v && set({ [key === 'left' ? 'faceLeft' : 'faceRight']: v })}
    />
  );
  const end = (key: 'start' | 'end', label: string) => (
    <AutoNumber
      label={label}
      testid={`beambox-${key}`}
      value={same(list.map((b) => b.box.ends?.[key] ?? 0))}
      manual={list.some((b) => b.box.ends?.[key] !== undefined)}
      auto="podle trámu a stěn"
      on={(v) => set({ [`${key}Offset`]: v })}
    />
  );
  return (
    <Section
      title="Čela a konce"
      info="Vlevo a vpravo je ve směru osy trámu. Kladné odsazení konce kaslík zkrátí."
    >
      {face('left', 'Čelo vlevo')}
      {face('right', 'Čelo vpravo')}
      {end('start', 'Od začátku trámu (mm)')}
      {end('end', 'Od konce trámu (mm)')}
    </Section>
  );
}

export function SelectedBeamBoxesInfo({ s }: { s: Session }) {
  const list = s.selection.of('beamBoxIds').flatMap((id) => solvedBox(s.model, id) ?? []);
  if (!list.length) return null;
  const beamBoxIds = list.map((b) => b.box.id);
  const part = {
    s,
    list,
    set: (p: Record<string, unknown>) => void s.run('beamBox.update', { beamBoxIds, ...p }),
  };
  const issues = [...new Set(list.flatMap((b) => boxIssues(s.model, b).map((i) => i.message)))];
  return (
    <div data-testid="beambox-info" key={beamBoxIds.join()}>
      {issues.length > 0 && (
        <section class="ib-warn" data-testid="beambox-issues">
          {issues.map((i) => (
            <p key={i}>{i}</p>
          ))}
        </section>
      )}
      <Size {...part} />
      <Gaps {...part} />
      <Cladding {...part} />
      <Ends {...part} />
      <section>
        <button data-testid="beambox-delete" onClick={() => s.run('selection.delete', { beamBoxIds })}>
          Smazat <kbd>Del</kbd>
        </button>
      </section>
    </div>
  );
}
