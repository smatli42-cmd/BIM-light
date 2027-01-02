// Info box kaslíku na trám (docs/navrh-rovny-podhled.md): rozměr podle trámu nebo ručně, odsazení po stranách, obložení,
// čela a konce. Každá změna je příkaz beamBox.update, stejně jako u AI.
import { boxIssues, boxWidthText, BOX_BOARDS, BOX_WIDTH, solvedBox, type BoxSolved } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { NumberInput } from '../NumberInput.tsx';
import { mm, Row, Select } from '../infobox/beam-fields.tsx';
import { Section } from '../infobox/Section.tsx';
import { AutoNumber, same, tenth, type Part } from './box-fields.tsx';
import { PartWidths } from './PartWidths.tsx';
import { Ends, Gaps } from './BoxSides.tsx';

function Size({ s, list, set }: Part) {
  const base = (b: BoxSolved) => s.model.storeys[b.box.storeyId]?.elevation ?? 0;
  const beams = list.every((b) => b.box.host.kind === 'beams');
  // Kaslík s různou šířkou nemá v poli jedno číslo; zadané číslo z něj udělá jednu šířku.
  const width = same(list.map((b) => (b.widths.length > 1 ? undefined : tenth(b.width))));
  const widths = same(list.map(boxWidthText));
  const under = same(list.map((b) => (b.hull.z0 === null ? null : tenth(b.hull.z0 - b.bottom))));
  return (
    <Section
      title="Rozměr"
      info="Šířka a dno se počítají z trámu, mezery a obložení. Kde je ocel nebo další trám jen na části délky, je tam kaslík širší a každá část má pod šířkou vlastní pole. Přepsaná hodnota zůstane i po posunu trámu."
    >
      {beams ? (
        <AutoNumber
          label="Šířka (mm)"
          testid="beambox-width"
          value={width}
          manual={list.some((b) => b.parts.some((p) => p.manual))}
          auto="podle trámu"
          rule={BOX_WIDTH}
          on={(width) => set({ width })}
        />
      ) : (
        <label>
          Šířka (mm)
          <NumberInput
            testid="beambox-width"
            value={width}
            rule={BOX_WIDTH}
            onSet={(width) => set({ width })}
          />
        </label>
      )}
      {widths?.includes('/') && <Row label="Šířky po délce" value={`${widths} mm`} testid="beambox-widths" />}
      <PartWidths s={s} list={list} set={set} />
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
