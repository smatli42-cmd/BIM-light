// Latě a lamely (Desky a tvary): na svislou nebo ohýbanou desku, průřez obrázkem, rozteč nebo počet a podklad.
import {
  outerGraphicSide,
  SLAT_JUSTIFY,
  slatLayoutOf,
  type Cabinet,
  type SlatClad,
  type SlatJustify,
  type SlatLayoutKind,
} from '@bim-light/core';
import { useState } from 'preact/hooks';
import { Num, Select } from '../../cabinet-panel/fields.tsx';
import { pickedBoard, type MenuCtx } from '../ctx.ts';
import { Act, Note, Section, Tabs } from '../parts.tsx';
import { profileItems, ProfileTiles, type ProfileChoice } from './profile-tiles.tsx';

const KINDS: readonly (readonly [SlatLayoutKind, string])[] = [
  ['pitch', 'Rozteč'],
  ['maxPitch', 'Největší'],
  ['count', 'Počet'],
];
const JUSTIFY: Readonly<Record<SlatJustify, string>> = {
  start: 'od začátku',
  center: 'na střed',
  end: 'od konce',
};
const BACKING = [
  ['none', 'Bez podkladu'],
  ['felt', 'Filc'],
  ['board', 'Deska'],
] as const;

const isSlat = (key: string) => /^(lamela|pulkulata)/.test(key);

/** Kam lamely jdou: ohýbané desky a oba líce svislých desek. */
const hostsOf = (c: Cabinet) => [
  ...(c.bentBoards ?? []).map((b) => [`bent:${b.id}`, b.name] as const),
  ...c.boards
    .filter((b) => b.orientation !== 'flat')
    .flatMap((b) => [
      [`board:${b.id}:front`, `${b.name}, ${b.orientation === 'side' ? 'levá strana' : 'zepředu'}`] as const,
      [`board:${b.id}:back`, `${b.name}, ${b.orientation === 'side' ? 'pravá strana' : 'zezadu'}`] as const,
    ]),
];
const hostKey = ({ host: h }: SlatClad) =>
  h.kind === 'bent' ? `bent:${h.id}` : h.kind === 'board' ? `board:${h.id}:${h.face}` : 'path';
function hostParam(key: string) {
  const [kind, id, face] = key.split(':');
  return kind === 'bent' ? { kind, id } : { kind, id, face };
}

function Layout({ x: { s, c }, l }: { x: MenuCtx; l: SlatClad }) {
  const set = (p: object) => s.run('cabinet.setSlats', { cabinetId: c.id, id: l.id, ...p });
  const of = `${c.id}/${l.id}`;
  const { kind, value, justify } = l.layout;
  // Přepnutí drží, co je vidět: počet podle dnešní rozteče a naopak.
  const now = slatLayoutOf(s.model, c, l);
  const swap = (k: SlatLayoutKind) => {
    const v = k === 'count' ? now?.positions.length : kind === 'count' ? now?.pitch : value;
    set({ layout: { kind: k, value: Math.max(1, Math.round(v || 40)) } });
  };
  return (
    <>
      <Tabs testid="cm-slats-kind" label="Rozmístění" value={kind} items={KINDS} on={swap} />
      <div class="cp-row3">
        <Num
          label={kind === 'count' ? 'Počet' : 'Rozteč'}
          unit={kind === 'count' ? 'ks' : 'mm'}
          testid="cm-slats-value"
          of={of}
          value={value}
          on={(v) => set({ layout: { value: v } })}
        />
        <Num
          label="Od začátku"
          testid="cm-slats-from"
          of={of}
          value={l.from ?? 0}
          on={(from) => set({ from })}
        />
        <Num label="Od konce" testid="cm-slats-to" of={of} value={l.to ?? 0} on={(to) => set({ to })} />
      </div>
      <div class="cp-row3">
        <Num label="Spodek" testid="cm-slats-z" of={of} value={l.z} on={(z) => set({ z })} />
        <Num
          label="Délka"
          testid="cm-slats-height"
          of={of}
          value={l.height}
          on={(height) => set({ height })}
        />
        {kind === 'pitch' && (
          <Select
            label="Zarovnat"
            testid="cm-slats-justify"
            value={justify}
            items={SLAT_JUSTIFY.map((k) => [k, JUSTIFY[k]] as const)}
            on={(k) => set({ layout: { justify: k } })}
          />
        )}
      </div>
    </>
  );
}

function Clad({ x, l }: { x: MenuCtx; l: SlatClad }) {
  const { s, c } = x;
  const now = slatLayoutOf(s.model, c, l);
  const set = (p: object) => s.run('cabinet.setSlats', { cabinetId: c.id, id: l.id, ...p });
  const hosts = hostsOf(c);
  const back = l.backing;
  return (
    <Section
      title={`${l.name}: ${now?.positions.length ?? 0} ks po ${Math.round((now?.pitch ?? 0) * 10) / 10} mm`}
    >
      <div class="cm-dnes" data-testid={`cm-slats-${l.id}`}>
        {now?.warnings.map((w) => (
          <Note key={w}>{w}</Note>
        ))}
        {hosts.some(([k]) => k === hostKey(l)) && (
          <Select
            label="Na"
            testid="cm-slats-host"
            value={hostKey(l)}
            items={hosts}
            on={(k) => set({ host: hostParam(k) })}
          />
        )}
        <ProfileTiles list={profileItems(s.model, isSlat)} now={l.profileId} on={set} />
        <Layout x={x} l={l} />
        <div class="cp-row2">
          <Select
            label="Podklad"
            testid="cm-slats-backing"
            value={back?.kind ?? 'none'}
            items={BACKING}
            on={(kind) => set({ backing: kind === 'none' ? null : { kind } })}
          />
          {back && (
            <Num
              label="Tl. podkladu"
              testid="cm-slats-backing-t"
              of={`${c.id}/${l.id}`}
              value={back.thickness}
              on={(thickness) => set({ backing: { thickness } })}
            />
          )}
        </div>
        <div class="cm-tlac">
          <Act
            testid={`cm-slats-delete-${l.id}`}
            run={() => s.run('cabinet.deleteSlats', { cabinetId: c.id, id: l.id })}
          >
            Smazat
          </Act>
        </div>
      </div>
    </Section>
  );
}

/** Nové lamely: vybraná svislá deska je hostitelem hned, jinak se vybere ze seznamu. */
function NewSlats({ x }: { x: MenuCtx }) {
  const { s, c } = x;
  const hosts = hostsOf(c);
  const b = pickedBoard(c);
  // Vybraná deska se obkládá zvenku; pravý bok a čelní deska pultu mají ven rub.
  const out = b && ['back', 'right'].includes(outerGraphicSide(c, b)) ? 'back' : 'front';
  const [picked, setPicked] = useState(b ? `board:${b.id}:${out}` : '');
  const [profile, setProfile] = useState<ProfileChoice>({ template: 'lamela-27x13' });
  const host = hosts.some(([k]) => k === picked) ? picked : hosts[0]?.[0];
  if (!host) return <Note>Lamely jdou na svislou nebo ohýbanou desku. Tenhle kus zatím žádnou nemá.</Note>;
  const list = profileItems(s.model, isSlat);
  const key = 'template' in profile ? profile.template : profile.profileId;
  return (
    <Section title="Nové lamely">
      <div class="cm-dnes">
        <Select label="Na" testid="cm-slats-new-host" value={host} items={hosts} on={setPicked} />
        <ProfileTiles
          list={list.map((p) => ({ ...p, own: true }))}
          now={list.some((p) => p.key === key) ? key : list.find((p) => p.name.startsWith('Lamela 27'))?.key}
          on={setProfile}
        />
        <Act
          testid="cm-slats-add"
          full
          run={() => s.run('cabinet.addSlats', { cabinetId: c.id, host: hostParam(host), ...profile })}
        >
          Přidat lamely
        </Act>
      </div>
    </Section>
  );
}

export const SlatsPage = ({ x }: { x: MenuCtx }) => (
  <>
    {(x.c.slatClads ?? []).map((l) => (
      <Clad key={l.id} x={x} l={l} />
    ))}
    <NewSlats key={x.c.id} x={x} />
  </>
);
