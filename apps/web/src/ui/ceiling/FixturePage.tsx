// Stránka vybraného zařízení v podhledu (docs/navrh-podhledy, stav zn): poloha od stěn, rozměry a návrat na podhled; u řady
// její míry (RowForm.tsx). Všechno mění příkazy ceiling.updateFixture a ceiling.setFixtureRow.
import {
  fixtureClear,
  fixtureGaps,
  fixtureKindOf,
  fixturePlace,
  fixtureProblem,
  fixtureRowOf,
  fixtureTile,
  type Fixture,
  type LevelSide,
} from '@bim-light/core';
import { ceilingOfFixtures, deleteFixtures, pickedRow, showCeiling } from '../../session/ceiling-fixture.ts';
import type { Session } from '../../session/session.ts';
import { Act, Note, Section } from '../cabinet-menu/parts.tsx';
import { Num } from '../cabinet-panel/fields.tsx';
import { TextField } from '../infobox/RoomFields.tsx';
import { HeadAct, mm } from './fields.tsx';
import { FixturePic } from './FixtureTiles.tsx';
import { RowForm } from './RowForm.tsx';
import { tilesOn } from './TileGrid.tsx';

interface Q {
  readonly s: Session;
  readonly list: readonly Fixture[];
}
type One = { readonly s: Session; readonly x: Fixture };

const update = (s: Session, list: readonly Fixture[], p: Record<string, unknown>) =>
  void s.run('ceiling.updateFixture', { fixtureIds: list.map((x) => x.el.id), ...p });

const SIDES: readonly (readonly [LevelSide, string])[] = [
  ['left', 'Zleva'],
  ['right', 'Zprava'],
  ['top', 'Shora'],
  ['bottom', 'Zdola'],
];

function Head({ s, list, title, note }: Q & { title: string; note: string }) {
  const [first] = list;
  return (
    <header class="cm-hd">
      <FixturePic kind={list.length > 1 ? 'row' : first ? fixtureKindOf(first.type) : null} />
      <div>
        <h2 data-testid="infobox-title">{title}</h2>
        <p>{note}</p>
      </div>
      <div class="cm-ak">
        <HeadAct
          testid="ceiling-fixture-delete"
          label="Smazat"
          icon="trash"
          run={() => deleteFixtures(s, list)}
        />
        <HeadAct
          testid="ceiling-fixture-close"
          label="Celý podhled"
          icon="close"
          run={() => showCeiling(s, ceilingOfFixtures(s, list))}
        />
      </div>
    </header>
  );
}

/** Rozměry vybraných kusů jednoho typu. */
function Sizes({ s, list }: Q) {
  const [first] = list;
  if (!first || list.some((x) => x.type !== first.type)) return null;
  const { body } = first;
  const field = (key: 'width' | 'depth' | 'hang', label: string) => (
    <Num
      key={key}
      label={label}
      testid={`ceiling-fixture-${key}`}
      value={Math.round(body[key] ?? 0)}
      mixed={list.some((x) => x.body[key] !== body[key])}
      of={list.map((x) => x.el.id).join()}
      on={(v) => update(s, list, { [key]: v })}
    />
  );
  return (
    <Section title="Rozměry">
      <div class="cp-row2">
        {field('width', body.round ? 'Průměr' : 'Délka')}
        {!body.round && field('depth', 'Šířka')}
        {body.hang !== undefined && field('hang', 'Délka závěsu')}
      </div>
    </Section>
  );
}

/** Kusy v kazetách jedním klikem na středy svých kazet. */
const ToTile = ({ s, list }: Q) =>
  tilesOn() && list.every((x) => fixtureTile(s.model, x)) ? (
    <Act testid="ceiling-fixture-tile" run={() => update(s, list, { tile: true })}>
      Na střed kazety
    </Act>
  ) : null;

function Position({ s, x }: One) {
  const gaps = fixtureGaps(s.model, x);
  const row = fixtureRowOf(s.model, x.el.id);
  return (
    <>
      {gaps && (
        <Section title="Poloha od stěn">
          <div class="cp-row4">
            {SIDES.map(([side, label]) => (
              <Num
                key={side}
                label={label}
                testid={`ceiling-fixture-${side}`}
                value={Math.round(gaps[side])}
                unit=""
                of={x.el.id}
                on={(v) => update(s, [x], { [side]: v })}
              />
            ))}
          </div>
        </Section>
      )}
      <div class="cm-tlac">
        <Act testid="ceiling-fixture-axis" run={() => update(s, [x], { axis: true })}>
          Na osu úrovně
        </Act>
        <ToTile s={s} list={[x]} />
        {row.length > 1 && (
          <Act testid="ceiling-fixture-row" run={() => s.selection.only('electroIds', row)}>
            {`Celá řada (${row.length})`}
          </Act>
        )}
      </div>
    </>
  );
}

function OneFixture({ s, x }: One) {
  const problem = fixtureProblem(s.model, x);
  const place = fixturePlace(s.model, x);
  return (
    <>
      <Head s={s} list={[x]} title={x.type.name} note="Zařízení v podhledu" />
      <div class="cm-in" data-testid="ceiling-fixture">
        {problem && (
          <p class="vzkaz" data-testid="ceiling-fixture-problem">
            {problem}
          </p>
        )}
        <Position s={s} x={x} />
        <Sizes s={s} list={[x]} />
        <TextField
          label="Označení"
          testid="ceiling-fixture-mark"
          value={x.el.mark}
          onSet={(mark) => update(s, [x], { mark })}
        />
        <p class="cm-pozn" data-testid="ceiling-fixture-clear">
          {`Spodek ${mm(fixtureClear(x, place))} mm nad podlahou.`}
        </p>
        <Note>
          {`${x.type.name} se drží podhledu: výšku bere z úrovně, ve které leží. Když úroveň smažete, zůstane v místnosti.`}
        </Note>
      </div>
    </>
  );
}

function SeveralFixtures({ s, list }: Q) {
  const [first] = list;
  const same = list.every((x) => x.type === first?.type);
  const row = pickedRow(
    s,
    list.map((x) => x.el.id),
  );
  const title = same && first ? `${first.type.name}, ${list.length} ks` : `Zařízení, ${list.length} ks`;
  return (
    <>
      <Head s={s} list={list} title={title} note={row ? 'Řada v podhledu' : 'Zařízení v podhledu'} />
      <div class="cm-in" data-testid="ceiling-row">
        {row && <RowForm s={s} row={row} />}
        <div class="cm-tlac">
          <ToTile s={s} list={list} />
        </div>
        <Sizes s={s} list={list} />
      </div>
    </>
  );
}

export function FixturePage({ s, list }: Q) {
  const [x] = list;
  if (!x) return null;
  return list.length > 1 ? <SeveralFixtures s={s} list={list} /> : <OneFixture s={s} x={x} />;
}
