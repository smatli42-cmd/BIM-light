// Sekce info boxu schodiště podle Arditu (katalog-schodiste 9a): Kontrola ČSN 73 4130 nahoře se stavem,
// Výstupní čára vlevo / osa / vpravo, V zalomení, Úroveň, Ramena a stupně, Výška (prázdné = podlaží),
// Zábradlí po nakreslení. Stejné sekce slouží nástroji (výchozí hodnoty) i vybranému schodišti (stair.update).
import { WINDER_METHODS, WINDER_METHOD_NAMES, type StairShape } from '@bim-light/core';
import type { ComponentChildren } from 'preact';
import { NumberInput } from '../NumberInput.tsx';
import { Section } from '../infobox/Section.tsx';
import { Input } from '../kit/Input.tsx';
import { typedNumber, type NumberRule } from '../kit/typed-number.ts';
import { MIXED, MixedOption } from '../kit/mixed.tsx';

/** undefined = vybraná schodiště se liší. */
export interface InstanceValues {
  lineAt: string | undefined;
  corner: string | undefined;
  winderMethod: string | undefined;
  width: number | undefined;
  baseOffset: number | undefined;
  height: number | null | undefined;
  railings: string | undefined;
}

export type SetValue = (key: keyof InstanceValues, v: unknown) => void;

export function Seg(props: {
  testid: string;
  value: string | undefined;
  items: readonly (readonly [string, string])[];
  on: (v: string) => void;
}) {
  return (
    <div class="seg" role="radiogroup" data-testid={props.testid}>
      {props.items.map(([v, label]) => (
        <button
          key={v}
          aria-pressed={props.value === v}
          data-testid={`${props.testid}-${v}`}
          onClick={() => props.on(v)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export function Pick(props: {
  label: string;
  testid: string;
  value: string | undefined;
  items: readonly (readonly [string, string])[];
  on: (v: string) => void;
}) {
  return (
    <label>
      {props.label}
      <select
        data-testid={props.testid}
        value={props.value ?? MIXED}
        onChange={(e) => props.on(e.currentTarget.value)}
      >
        <MixedOption on={props.value === undefined} />
        {props.items.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Num(props: {
  label: string;
  testid: string;
  value: number | undefined;
  on: (v: number) => void;
  of?: string;
  rule?: NumberRule | undefined;
}) {
  return (
    <label>
      {props.label}
      <NumberInput
        testid={props.testid}
        value={props.value}
        onSet={props.on}
        of={props.of}
        rule={props.rule}
      />
    </label>
  );
}

/** Číslo, které může být prázdné (null) – Ardit „Celková výška (prázdné = podlaží)“. */
export function OptNum(props: {
  label: string;
  testid: string;
  /** null = výchozí, undefined = vybrané kusy se liší. */
  value: number | null | undefined;
  placeholder: string;
  on: (v: number | null) => void;
  rule?: NumberRule | undefined;
}) {
  return (
    <label>
      {props.label}
      <Input
        data-testid={props.testid}
        value={props.value ?? ''}
        mixed={props.value === undefined}
        placeholder={props.placeholder}
        onChange={(e) => {
          const t = e.currentTarget.value.trim();
          const v = t === '' ? null : typedNumber(t, props.rule);
          if (v === null || Number.isFinite(v)) props.on(v);
        }}
      />
    </label>
  );
}

const LINE_AT = [
  ['left', 'vlevo'],
  ['center', 'osa'],
  ['right', 'vpravo'],
] as const;
const CORNERS = [
  ['landing', 'Podesta'],
  ['winders', 'Zabíhavé stupně'],
] as const;
const RAILINGS = [
  ['none', 'Žádné'],
  ['left', 'Vlevo'],
  ['right', 'Vpravo'],
  ['both', 'Obě strany'],
] as const;

interface InstanceProps {
  v: InstanceValues;
  set: SetValue;
  storeyHeight: number;
  tid: string;
  /** Předvolba tvaru (nástroj): čára ani zalomení se nevolí, dává je tvar. */
  shape?: StairShape | null;
  /** Meze polí podle příkazu. */
  limits: (key: 'width' | 'height') => NumberRule;
  /** Zalomení na každém lomu zvlášť (vybrané schodiště s více lomy). */
  corners?: ComponentChildren;
  /** Některé vybrané schodiště má zabíhavé stupně. */
  winding?: boolean;
  /** Stopa zadaná po zónách: čára, zalomení a šířka neplatí – tvar určují okraje zón. */
  zones?: boolean;
  /** Stopa po zónách má zabíhavé rameno (okraje s lomy): nabídne vyrovnání stupňů. */
  winders?: boolean;
  /** Přímé schodiště z čáry nemá lom: volba „V zalomení“ by nic nezměnila. */
  straight?: boolean;
  /** Lomy stopy po zónách (podesta / zabíhavé stupně). */
  turns?: ComponentChildren;
}

/** Poloha čáry v šířce ramene a zalomení (jen stopa z čáry). */
function LineSection({ v, set, tid, corners, straight, winding }: InstanceProps) {
  return (
    <Section
      title="Výstupní čára"
      testid={`${tid}-line`}
      info="Kde leží kreslená čára v šířce ramene (ve směru výstupu). V zalomení: podesta, nebo zabíhavé stupně (kosé, vyrovnané metodou úměrnosti nebo rozvinutí; šířka stupně na výstupní čáře zůstává b)."
    >
      <Seg testid={`${tid}-line-at`} value={v.lineAt} items={LINE_AT} on={(x) => set('lineAt', x)} />
      {!straight && (
        <Pick
          label="V zalomení"
          testid={`${tid}-corner`}
          value={v.corner}
          items={CORNERS}
          on={(x) => set('corner', x)}
        />
      )}
      {corners}
      {(v.corner === 'winders' || corners || winding) && <WinderPick v={v} set={set} tid={tid} />}
    </Section>
  );
}

function WinderPick({ v, set, tid }: Pick<InstanceProps, 'v' | 'set' | 'tid'>) {
  return (
    <Pick
      label="Vyrovnání stupňů"
      testid={`${tid}-winder-method`}
      value={v.winderMethod}
      items={WINDER_METHODS.map((m) => [m, WINDER_METHOD_NAMES[m]] as const)}
      on={(x) => set('winderMethod', x)}
    />
  );
}

/** Instance: poloha čáry, zalomení, úroveň, šířka ramene, výška, zábradlí. */
export function InstanceSections(props: InstanceProps) {
  const { v, set, tid } = props;
  return (
    <>
      {props.zones ? (
        <Section title="Stopa" testid={`${tid}-zones`}>
          <p>Stopa je zadaná po zónách – šířku a tvar ramen určují okraje zón, podestu její obrys.</p>
          {props.turns}
          {props.winders && <WinderPick {...props} />}
        </Section>
      ) : props.shape ? (
        props.shape.endsWith('winders') && (
          <Section title="V zalomení" testid={`${tid}-line`}>
            <WinderPick {...props} />
          </Section>
        )
      ) : (
        <LineSection {...props} />
      )}
      <Section title="Úroveň">
        <Num
          label="Posun spodku od podlaží"
          testid={`${tid}-base`}
          value={v.baseOffset}
          on={(x) => set('baseOffset', x)}
        />
      </Section>
      {!props.zones && (
        <Section title="Ramena a stupně">
          <Num
            label="Šířka ramene"
            testid={`${tid}-width`}
            value={v.width}
            rule={props.limits('width')}
            on={(x) => set('width', x)}
          />
        </Section>
      )}
      <Section title="Výška">
        <OptNum
          label="Celková výška (prázdné = podlaží)"
          testid={`${tid}-height`}
          value={v.height}
          placeholder={String(props.storeyHeight)}
          rule={props.limits('height')}
          on={(x) => set('height', x)}
        />
      </Section>
      <Section
        title="Zábradlí"
        info="Při vytvoření schodiště se přidá zábradlí na zvolenou stranu (jde za schodištěm). U hotového schodiště volba jen uloží; zábradlí přidá nástroj Zábradlí › Na schodiště."
      >
        <Pick
          label="Zábradlí po nakreslení"
          testid={`${tid}-railings`}
          value={v.railings}
          items={RAILINGS}
          on={(x) => set('railings', x)}
        />
      </Section>
    </>
  );
}
