// Vybraný základ: pas (maketa N3) – typ, vazba na stěnu, výšky a výsledek; patka (N4) má sekce v PadSections.tsx. Každá změna je příkaz footing.update
// (ruční úprava kusu, přežije přepočet); Zrušit ruční úpravy vrátí hodnoty ze založení a typu.
import {
  elevationText,
  footingCandidate,
  footingLength,
  footingLocks,
  footingMoved,
  footingQuantities,
  groundLevel,
  round2,
  soleOf,
  solvedFooting,
  totalQuantities,
  type Footing,
  type FootingSolved,
} from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { InstanceTypeTabs, Section } from '../infobox/Section.tsx';
import { StatusSelect } from '../infobox/StatusSelect.tsx';
import { openTypeEditor } from '../type-editor/TypeEditorDialog.tsx';
import {
  BottomField,
  dec,
  Info,
  mixedTop,
  mm,
  MmField,
  TopFields,
  TypeField,
  type Update,
} from './fields.tsx';
import { DrawingSection } from './DrawingSection.tsx';
import { OpeningsSection } from './OpeningsSection.tsx';
import { AddStep, StepsSection } from './StepsSection.tsx';
import { PadLevels, PadResult, PostSection } from './PadSections.tsx';
import { common, Tick } from '../kit/mixed.tsx';

const same = <T,>(xs: readonly T[]): boolean => xs.every((x) => JSON.stringify(x) === JSON.stringify(xs[0]));

type EndKey = 'start' | 'end';
const ENDS: readonly EndKey[] = ['start', 'end'];

/** „roh“ u spojeného konce, přesah v mm u volného; různé konce lomítkem. */
function endsText(f: FootingSolved): string {
  const text = ENDS.map((e, i) =>
    f.ends[e] === 'joined' ? 'roh' : String(f.values.ends[i] ?? f.type.endExtension),
  );
  return text[0] === text[1] ? (text[0] ?? '') : text.join(' / ');
}

/** Přesah volného konce; spojený konec drží napojení stěn. */
function EndsField({ f, update }: { f: FootingSolved; update: Update }) {
  if (ENDS.every((e) => f.ends[e] === 'joined'))
    return (
      <label>
        Přesah konce
        <input data-testid="footing-ends" value="roh" readOnly title="Oba konce drží napojení stěn" />
      </label>
    );
  return (
    <MmField
      label="Přesah konce"
      testid="footing-ends"
      title="Přesah volného konce za stěnu; prázdné = podle typu"
      value={endsText(f)}
      onSet={(v) => update({ ends: ENDS.map((e) => (f.ends[e] === 'free' ? v : null)) })}
    />
  );
}

function HostSection({ s, list, update }: { s: Session; list: readonly FootingSolved[]; update: Update }) {
  const first = list[0] as FootingSolved;
  const c = first.wall && footingCandidate(s.model, first.wall);
  return (
    <Section
      title="Vazba na stěnu"
      info="Pas sleduje střed nosné vrstvy stěny. V rohu a v T se pasy spojí samy."
    >
      {list.length === 1 && (
        <Info
          label="Pod stěnou"
          testid="footing-host"
          value={c ? `${c.place} ${c.thickness}` : 'samostatný pas'}
        />
      )}
      <label class="check">
        <Tick
          testid="footing-follow"
          checked={common(list, (f) => f.footing.place.on === 'host')}
          on={(followWall) => update({ followWall })}
        />
        Jde se stěnou
      </label>
      <div class="ft-two">
        <MmField
          label="Odsazení osy"
          testid="footing-offset"
          value={same(list.map((f) => f.values.offset)) ? first.values.offset : ''}
          onSet={(offset) => update({ offset: offset ?? 0 })}
        />
        {list.length === 1 && <EndsField f={first} update={update} />}
      </div>
    </Section>
  );
}

/** Horní líc a spára; pas s odskoky má spáru na začátku a na konci a nejmenší krytí (maketa N5). */
function LevelSection({ s, list, update }: { s: Session; list: readonly FootingSolved[]; update: Update }) {
  const first = list[0] as FootingSolved;
  const { range, floor, values } = first;
  const stepped = list.length === 1 && first.segments.length > 1;
  const ground = groundLevel(s.model, first.footing.storeyId);
  return (
    <Section
      title="Výšky"
      info="Základová spára je úroveň, na které pas stojí. Horní líc drží deska nad ním."
    >
      <TopFields
        value={values.top}
        mixed={mixedTop(list)}
        floor={floor}
        current={range.top}
        testid="footing"
        onSet={(top) => update({ top })}
      />
      <BottomField
        bottom={values.bottom ?? range.bottom - floor}
        mixed={common(list, (f) => f.floor + (f.values.bottom ?? f.range.bottom - f.floor)) === undefined}
        floor={floor}
        testid="footing"
        {...(stepped && { label: 'Spára na začátku od ±0,000 (mm)' })}
        onSet={(bottom) => update({ bottom })}
      />
      {stepped && (
        <Info
          label="Spára na konci"
          testid="footing-bottom-end"
          value={elevationText(first.segments[first.segments.length - 1]?.bottom ?? range.bottom)}
        />
      )}
      <Info
        label={stepped ? 'Nejmenší krytí' : 'Pod upraveným terénem'}
        testid="footing-depth"
        value={`${mm(ground - soleOf(first).high)} mm`}
      />
      {list.length === 1 && !first.footing.steps && (
        <>
          <Info label="Odskoky" value="žádné" />
          <AddStep s={s} f={first} />
        </>
      )}
    </Section>
  );
}

function ResultSection({ list }: { list: readonly FootingSolved[] }) {
  const one = list.length === 1 ? list[0] : undefined;
  const q = one ? footingQuantities(one) : totalQuantities(list);
  const work = list.some((f) => f.type.pour === 'formwork');
  const length = list.reduce((t, f) => t + footingLength(f), 0);
  return (
    <Section title="Výsledek" info="Průnik v rohu se počítá jednou.">
      <Info label="Délka osy" testid="footing-length" value={`${mm(length)} mm`} />
      <Info
        label={one ? 'Beton pasu' : 'Beton pasů'}
        testid="footing-concrete"
        value={`${dec(round2(q.concrete))} m³`}
      />
      {q.formwork > 0 && (
        <Info label="Ztracené bednění" testid="footing-formwork" value={`${dec(round2(q.formwork))} m²`} />
      )}
      <Info label="Pro výkop" value={work ? 'spára, obrys + 600' : 'spára, obrys pasu'} />
    </Section>
  );
}

/** Rozměr části: „600 × 500“, u patky „500 × 500 × 800“. */
function partText(f: FootingSolved, partId: string, height: number): string {
  const pad = f.pad?.sizes[partId];
  const plan = pad ? [pad.width, pad.length] : [f.widths[partId] ?? 0];
  return [...plan, height].map(mm).join(' × ');
}

/** Záložka Typ: části pasu ke čtení a odkaz na jejich úpravu. */
function TypeTab({ s, f }: { s: Session; f: FootingSolved }) {
  return (
    <Section
      title={f.pad ? 'Skladba patky' : 'Skladba pasu'}
      info={`Části shora dolů; platí pro všechny ${f.pad ? 'patky' : 'pasy'} typu.`}
    >
      <div class="ib-composition" data-testid="footing-parts">
        {f.parts.map(({ part, z0, z1 }) => (
          <Info key={part.id} label={part.name} value={partText(f, part.id, z1 - z0)} />
        ))}
        <Info label="Beton" value={f.type.concreteClass} />
      </div>
      <p class="muted">{f.pad ? 'Šířka × délka × výška v mm.' : 'Šířka × výška v mm.'}</p>
      <button data-testid="open-footing-type-editor" onClick={() => openTypeEditor(s, f.type.id)}>
        Upravit v editoru typů…
      </button>
    </Section>
  );
}

/** Kam se posunutý základ vrátí: pas pod stěnu, patka pod sloupek. */
const alignLabel = (moved: readonly FootingSolved[]) =>
  moved.every((x) => x.pad)
    ? 'Vrátit pod sloupek'
    : moved.some((x) => x.pad)
      ? 'Vrátit pod stěny a sloupky'
      : 'Vrátit pod stěnu';

function Actions({ s, footings }: { s: Session; footings: readonly Footing[] }) {
  const footingIds = footings.map((f) => f.id);
  const manual = footings.some((f) => footingLocks(f).length);
  const moved = footings.flatMap((f) => {
    const x = solvedFooting(s.model, f.id);
    return x && footingMoved(s.model, x) ? [x] : [];
  });
  return (
    <div class="ib-buttons">
      {moved.length > 0 && (
        <button
          data-testid="footing-align"
          title="Zruší jen ruční posun a natočení; vlastní rozměry a výšky zůstanou"
          onClick={() => s.run('footing.alignToWall', { footingIds: moved.map((x) => x.footing.id) })}
        >
          {alignLabel(moved)}
        </button>
      )}
      {manual && (
        <button
          data-testid="footing-reset"
          title="Vrátí polohu, rozměry a výšky podle založení a typu"
          onClick={() => s.run('footing.resetManual', { footingIds })}
        >
          Zrušit ruční úpravy
        </button>
      )}
      <button data-testid="footing-delete" onClick={() => s.run('footing.delete', { footingIds })}>
        Smazat <kbd>Del</kbd>
      </button>
    </div>
  );
}

/** Sekce pasu: bez odskoků podle makety N3, s odskoky podle N5 (vazba na stěnu až na konci). */
function StripSections(p: { s: Session; list: readonly FootingSolved[]; update: Update }) {
  const one = p.list.length === 1 ? p.list[0] : undefined;
  const stepped = one?.footing.steps ? one : null;
  return (
    <>
      {stepped ? <StepsSection s={p.s} f={stepped} update={p.update} /> : <HostSection {...p} />}
      <LevelSection {...p} />
      {one && one.openings.length > 0 && <OpeningsSection s={p.s} f={one} />}
      <DrawingSection s={p.s} list={p.list} />
      <ResultSection list={p.list} />
      {stepped && <HostSection {...p} />}
    </>
  );
}

export function SelectedFootingsInfo({ s, footings }: { s: Session; footings: readonly Footing[] }) {
  const [tab, setTab] = useState<'instance' | 'type'>('instance');
  const list = footings.flatMap((f) => solvedFooting(s.model, f.id) ?? []);
  const first = list[0];
  if (!first) return <Actions s={s} footings={footings} />;
  const footingIds = footings.map((f) => f.id);
  const update: Update = (p) => s.run('footing.update', { footingIds, ...p });
  const oneType = same(list.map((f) => f.type.id));
  // Patky a pasy dohromady: jen co mají společné (výsledek a smazání).
  const shape = same(list.map((f) => f.type.shape)) ? first.type.shape : null;
  return (
    <div data-testid="footing-info">
      <InstanceTypeTabs value={tab} onPick={setTab} />
      {shape && (
        <TypeField
          s={s}
          shape={shape}
          value={oneType ? first.type.id : ''}
          testid="footing-type"
          onPick={(typeId) => s.run('footing.setType', { footingIds, typeId })}
        />
      )}
      {tab === 'type' ? (
        oneType && <TypeTab s={s} f={first} />
      ) : (
        <>
          {shape === 'pad' && (
            <>
              <PostSection s={s} list={list} update={update} />
              <PadLevels s={s} list={list} update={update} />
              <PadResult s={s} list={list} />
            </>
          )}
          {shape === 'strip' && <StripSections s={s} list={list} update={update} />}
          {!shape && <ResultSection list={list} />}
          <StatusSelect
            testid="footing-status"
            value={same(footings.map((f) => f.status)) ? footings[0]?.status : undefined}
            onPick={(status) => update({ status })}
          />
          <Actions s={s} footings={footings} />
        </>
      )}
    </div>
  );
}
