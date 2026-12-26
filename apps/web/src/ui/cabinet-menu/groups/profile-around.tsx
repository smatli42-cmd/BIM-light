// Profil kolem korpusu (sokl, římsa): které strany obejde, výška a průřez. Stejná část je v Soklu, v Lištách i u vybrané
// lišty. Dráhu, kterou nakreslil člověk, má stránka Profil po dráze.
import {
  PART_SIDES,
  profilePickId,
  sidesPath,
  type Cabinet,
  type CabinetProfilePart,
  type PartSide,
} from '@bim-light/core';
import { pickBoard } from '../../../session/cabinet-board.ts';
import { openMenuPage } from '../../../session/cabinet-menu.ts';
import { Num } from '../../cabinet-panel/fields.tsx';
import type { MenuCtx } from '../ctx.ts';
import { Act, Row, Section } from '../parts.tsx';
import { profileItems, ProfileTiles } from './profile-tiles.tsx';

const SIDE_NAMES: Readonly<Record<PartSide, string>> = { left: 'Vlevo', front: 'Vpředu', right: 'Vpravo' };
const isMould = (key: string) => key === '' || /^(sokl|hrana|vlys|flat|lamela|pulkulata)/.test(key);

/** Dílce po obvodu i nakreslené, bez nohou a lubů stolu. */
export const ownParts = (c: Cabinet) => (c.profileParts ?? []).filter((p) => !p.gen);

/** Všechny souvislé volby stran (levý a pravý bok bez čela nenavazují). */
const CHOICES: readonly (readonly PartSide[])[] = [
  ['left', 'front', 'right'],
  ['front'],
  ['left', 'front'],
  ['front', 'right'],
  ['left'],
  ['right'],
];

/** Strany, po kterých dílec obchází korpus; nakreslená nebo jiná dráha = null. */
export function sidesOf(c: Cabinet, p: CabinetProfilePart): readonly PartSide[] | null {
  if (p.arcs?.some(Boolean) || p.closed || (p.plane && p.plane !== 'plan')) return null;
  const z = p.path[0]?.z ?? 0;
  const eq = (q: ReturnType<typeof sidesPath>) =>
    q?.length === p.path.length &&
    q.every((a, i) => {
      const b = p.path[i];
      return !!b && Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 1;
    });
  return CHOICES.find((sides) => eq(sidesPath(c, sides, z))) ?? null;
}

export const aroundOf = (c: Cabinet) => ownParts(c).filter((p) => sidesOf(c, p));

/** Pole dílce kolem korpusu: strany, výška, průřez, smazat. */
export function AroundFields({ x, p }: { x: MenuCtx; p: CabinetProfilePart }) {
  const { s, c } = x;
  const sides = sidesOf(c, p) ?? [];
  const set = (q: object) => s.run('cabinet.setProfilePart', { cabinetId: c.id, partId: p.id, ...q });
  const toggle = (v: PartSide) => {
    const want = PART_SIDES.filter((k) => (k === v ? !sides.includes(k) : sides.includes(k)));
    if (!CHOICES.some((q) => q.join() === want.join()))
      return s.toast('Profil musí obejít korpus souvisle: levý a pravý bok spojuje čelo.');
    set({ sides: want, z: p.path[0]?.z ?? 0 });
  };
  return (
    <div class="cm-dnes" data-testid={`cm-around-${p.id}`}>
      <div class="cm-tlac">
        {PART_SIDES.map((v) => (
          <Act key={v} testid={`cm-around-${v}`} on={sides.includes(v)} run={() => toggle(v)}>
            {SIDE_NAMES[v]}
          </Act>
        ))}
      </div>
      <div class="cp-row3">
        <Num
          label="Od spodku"
          testid="cm-around-z"
          of={`${c.id}/${p.id}`}
          value={Math.round(p.path[0]?.z ?? 0)}
          on={(z) => set({ sides, z })}
        />
      </div>
      <ProfileTiles list={profileItems(s.model, isMould)} now={p.profileId} on={set} />
      <div class="cm-tlac">
        <Act
          testid={`cm-around-delete-${p.id}`}
          run={() => s.run('cabinet.deleteProfilePart', { cabinetId: c.id, partId: p.id })}
        >
          Smazat profil
        </Act>
      </div>
    </div>
  );
}

/** Profily kolem korpusu na stránce soklu a lišt; nakreslené vede řádek na Profil po dráze. */
export function AroundParts({ x }: { x: MenuCtx }) {
  const list = aroundOf(x.c);
  const drawn = ownParts(x.c).length - list.length;
  return (
    <>
      {list.map((p) => (
        <Section key={p.id} title={`Profil kolem: ${p.name}`}>
          <AroundFields x={x} p={p} />
        </Section>
      ))}
      <Row
        testid="cm-profile"
        name="Profil po dráze"
        pic="listaD"
        note={drawn ? `nakreslené: ${drawn}` : 'dráhu nakreslíte'}
        run={() => openMenuPage(x.s, x.c, 'profil', 'pridat')}
      />
    </>
  );
}

/** Vloží profil kolem korpusu a vybere ho; `z` odspodu. */
export function addAround({ s, c }: Pick<MenuCtx, 's' | 'c'>, z: number, name: string) {
  const r = s.run('cabinet.addProfilePart', {
    ...{ cabinetId: c.id, template: 'sokl-tvarovany', z, name },
    sides: [...PART_SIDES],
  });
  return r.ok ? r.created[0] : undefined;
}

export const pickPart = ({ s, c }: Pick<MenuCtx, 's' | 'c'>, id: string) =>
  pickBoard(s, c.id, profilePickId({ id }));
