// Sekce info boxu zábradlí (katalog-schodiste 32–33, Ardit Zábradlí): Kontrola ČSN 74 3305 nahoře, typ
// (Madlo, Sloupky, Výplň, Madlo a úseky). Každá změna typu = railingType.update (Undo), překreslí všechna
// zábradlí typu.
import {
  POST_PROFILE_KEYS,
  POST_PROFILES,
  RAIL_PROFILE_KEYS,
  RAIL_PROFILES,
  type RailingCheck,
  type RailingType,
} from '@bim-light/core';
import type { ComponentChildren } from 'preact';
import type { Session } from '../../session/session.ts';
import { Section } from '../infobox/Section.tsx';
import { Num, Pick } from '../stair/StairFields.tsx';
import { openTypeEditor } from '../type-editor/TypeEditorDialog.tsx';
import { WithPicture } from '../type-editor/OptionPicture.tsx';

/** Kontrola ČSN 74 3305 se stavem pravidel (✓ / ⚠) a mezí v závorce. */
export function RailingChecks(props: { checks: readonly RailingCheck[] | null; extra?: ComponentChildren }) {
  return (
    <Section
      title="Kontrola ČSN 74 3305"
      testid="railing-checks"
      info="Kontrola upozorní, nebrání. Výška podle volné hloubky spočtené z modelu; hodnoty sady pravidel jsou k ověření v textu normy."
    >
      <ul class="stair-checks">
        {(props.checks ?? []).map((c) => (
          <li
            key={c.key}
            class={c.ok ? 'ok' : 'warn'}
            title={c.source}
            data-testid={`railing-check-${c.key}`}
          >
            {c.ok ? '✓' : '⚠'} {c.text}
          </li>
        ))}
      </ul>
      {props.extra}
    </Section>
  );
}

const PROFILES = RAIL_PROFILE_KEYS.map((k) => [k, RAIL_PROFILES[k].name] as const);
const POST_KINDS = POST_PROFILE_KEYS.map((k) => [k, POST_PROFILES[k].name] as const);
const INFILLS = [
  ['bars', 'svislé pruty'],
  ['cables', 'vodorovná lanka'],
  ['glass', 'sklo'],
  ['panel', 'plech / tahokov'],
  ['none', 'bez výplně'],
] as const;
const ENDS = [
  ['straight', 'rovně'],
  ['down', 'ohyb dolů'],
] as const;
const MOUNTS = [
  ['top', 'shora na nášlap'],
  ['side', 'z boku do schodnice'],
] as const;
const ON_TREAD = [
  ['front', 'u přední hrany'],
  ['middle', 'uprostřed'],
  ['back', 'u zadní hrany'],
] as const;
type Items = readonly (readonly [string, string])[];

type Up = (p: Record<string, unknown>) => void;
type NumField = readonly [string, string, (t: RailingType) => number, (v: number) => Record<string, unknown>];

/** Číselná pole typu po sekcích: popisek, testid, hodnota, změna (railingType.update). */
const NUMS: Record<string, readonly NumField[]> = {
  Madlo: [
    ['Šířka (Ø)', 'rail-w', (t) => t.topRail.width, (v) => ({ topRail: { width: v } })],
    ['Výška průřezu', 'rail-d', (t) => t.topRail.depth, (v) => ({ topRail: { depth: v } })],
  ],
  Sloupky: [
    ['Průřez podél trasy (0 = bez sloupků)', 'post', (t) => t.posts.width, (v) => ({ posts: { width: v } })],
    ['Průřez napříč', 'post-d', (t) => t.posts.depth, (v) => ({ posts: { depth: v } })],
    ['Největší rozteč', 'spacing', (t) => t.posts.spacing, (v) => ({ posts: { spacing: v } })],
    ['Kotvení z boku – délka pod nášlap', 'anchor', (t) => t.posts.anchor, (v) => ({ posts: { anchor: v } })],
  ],
  Výplň: [
    ['Světlá mezera / rozteč lanek', 'gap', (t) => t.infill.spacing, (v) => ({ infill: { spacing: v } })],
    ['Průřez / tloušťka', 'size', (t) => t.infill.size, (v) => ({ infill: { size: v } })],
    ['Spodní mezera', 'bottom', (t) => t.infill.bottomGap, (v) => ({ infill: { bottomGap: v } })],
  ],
  'Madlo a úseky': [
    ['Přesah madla na začátku', 'ext-start', (t) => t.extensionStart, (v) => ({ extensionStart: v })],
    ['Přesah madla na konci', 'ext-end', (t) => t.extensionEnd, (v) => ({ extensionEnd: v })],
  ],
};

/** Klíč obrázku volby (type-picture/railing-options.ts) podle testid pole. */
const PICS: Record<string, string> = {
  profile: 'topRail.profile',
  'post-profile': 'posts.profile',
  mount: 'posts.mount',
  'on-tread': 'posts.onTread',
  infill: 'infill.kind',
  end: 'end',
  'rail-w': 'topRail.width',
  'rail-d': 'topRail.depth',
  post: 'posts.width',
  'post-d': 'posts.depth',
  spacing: 'posts.spacing',
  anchor: 'posts.anchor',
  gap: 'infill.spacing',
  size: 'infill.size',
  bottom: 'infill.bottomGap',
  'ext-start': 'extensionStart',
  'ext-end': 'extensionEnd',
};

const nums = (title: string, t: RailingType, up: Up) =>
  (NUMS[title] ?? []).map(([label, id, get, patch]) => (
    <Num
      key={id}
      label={label}
      testid={`railing-type-${id}`}
      pic={PICS[id]}
      value={get(t)}
      on={(v) => up(patch(v))}
    />
  ));

/** Typ zábradlí: Madlo, Sloupky, Výplň, Madlo a úseky. */
export function RailingTypeSections({ s, t }: { s: Session; t: RailingType | undefined }) {
  if (!t) return <p class="muted">Typy zábradlí se zkopírují z knihovny s prvním zábradlím.</p>;
  const up: Up = (p) => s.run('railingType.update', { typeId: t.id, ...p });
  // Profil z nabídky nastaví i rozměry a materiál (kov / dřevo).
  const prof = (part: 'rail' | 'post', profile: string) =>
    s.run('railingType.setProfile', { typeId: t.id, part, profile });
  const pick = (label: string, id: string, value: string, items: Items, on: (v: string) => void) => (
    <Pick label={label} testid={`railing-type-${id}`} pic={PICS[id]} value={value} items={items} on={on} />
  );
  return (
    <>
      <Section title="Madlo">
        <WithPicture first="topRail.profile">
          {pick('Profil', 'profile', t.topRail.profile, PROFILES, (v) => prof('rail', v))}
          {nums('Madlo', t, up)}
        </WithPicture>
      </Section>
      <Section
        title="Sloupky"
        info="Na rameni stojí sloupek na každém n-tém stupni, na všech stupních na stejném místě (rozteč po sklonu nejvýš největší rozteč); na podestě a desce v lomech, na koncích a mezi nimi rovnoměrně."
      >
        <WithPicture first="posts.mount">
          {pick('Profil', 'post-profile', t.posts.profile, POST_KINDS, (v) => prof('post', v))}
          {pick('Kotvení', 'mount', t.posts.mount, MOUNTS, (v) => up({ posts: { mount: v } }))}
          {pick('Místo na stupni', 'on-tread', t.posts.onTread, ON_TREAD, (v) =>
            up({ posts: { onTread: v } }),
          )}
          {nums('Sloupky', t, up)}
        </WithPicture>
      </Section>
      <Section title="Výplň">
        <WithPicture first="infill.kind">
          {pick('Výplň', 'infill', t.infill.kind, INFILLS, (v) => up({ infill: { kind: v } }))}
          {nums('Výplň', t, up)}
        </WithPicture>
      </Section>
      <Section
        title="Madlo a úseky"
        info="Přesah z typu platí na konci na rameni schodiště (ČSN 73 4130 – přes první a poslední stupeň); u zábradlí jde zadat zvlášť a platí na každém konci."
      >
        <WithPicture first="extensionStart">
          {nums('Madlo a úseky', t, up)}
          {pick('Zakončení madla', 'end', t.end, ENDS, (v) => up({ end: v }))}
        </WithPicture>
      </Section>
    </>
  );
}

/** Výběr typu zábradlí a Duplikovat. */
export function RailingTypeHeader(props: {
  s: Session;
  t: RailingType | undefined;
  pick: (id: string) => void;
}) {
  const { s, t } = props;
  const types = Object.values(s.model.railingTypes);
  if (!t) return <p class="muted">Výchozí typ „Ocel – svislé pruty“ se vytvoří s prvním zábradlím.</p>;
  return (
    <>
      <Pick
        label="Typ"
        testid="railing-type"
        value={t.id}
        items={types.map((x) => [x.id, `${x.mark} ${x.name}`] as const)}
        on={props.pick}
      />
      <p class="muted">IfcRailingType</p>
      <div class="row-buttons">
        <button
          data-testid="railing-type-duplicate"
          onClick={() => s.run('railingType.duplicate', { typeId: t.id })}
        >
          Duplikovat
        </button>
        <button data-testid="railing-type-manager" onClick={() => openTypeEditor(s, t.id)}>
          Správce typů…
        </button>
      </div>
    </>
  );
}
