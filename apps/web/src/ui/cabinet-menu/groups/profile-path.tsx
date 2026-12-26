// Profil po dráze (Desky a tvary): průřez obrázkem, rovina a dráha nakreslená v Editoru 2D. Hotové profily mají pod sebou
// totéž; vybraná lišta v kresbě ukáže stejná pole v Nastavit.
import { PART_PLANES, PLANE_NAMES, type CabinetProfilePart, type PartPlane } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { editProfilePath } from '../../../session/board-shape.ts';
import { Num, Select } from '../../cabinet-panel/fields.tsx';
import type { MenuCtx } from '../ctx.ts';
import { Act, Note, Section } from '../parts.tsx';
import { AroundFields, ownParts, sidesOf } from './profile-around.tsx';
import { profileItems, ProfileTiles, type ProfileChoice } from './profile-tiles.tsx';

const PLANES = PART_PLANES.map((k) => [k, PLANE_NAMES[k]] as const);
const any = (key: string) => !/^hranol/.test(key);

/** Nakreslená lišta: rovina, kresba dráhy, průřez, natočení a smazání. */
function DrawnFields({ x, p }: { x: MenuCtx; p: CabinetProfilePart }) {
  const { s, c } = x;
  const now = p.plane ?? 'plan';
  const [plane, setPlane] = useState<PartPlane>(now);
  const set = (q: object) => s.run('cabinet.setProfilePart', { cabinetId: c.id, partId: p.id, ...q });
  return (
    <div class="cm-dnes" data-testid={`cm-part-${p.id}`}>
      <div class="cp-row2">
        <Select
          label="Rovina dráhy"
          testid={`cm-part-plane-${p.id}`}
          value={plane}
          items={PLANES}
          on={(v) => setPlane(v as PartPlane)}
        />
        <Num
          label="Natočení"
          unit="°"
          testid="cm-part-roll"
          of={`${c.id}/${p.id}`}
          value={p.roll ?? 0}
          on={(roll) => set({ roll })}
        />
      </div>
      <div class="cm-tlac">
        <Act
          testid={`cm-part-path-${p.id}`}
          run={() => void editProfilePath(s, c.id, p.id, plane !== now ? plane : undefined)}
        >
          Nakreslit dráhu
        </Act>
        <Act
          testid={`cm-part-delete-${p.id}`}
          run={() => s.run('cabinet.deleteProfilePart', { cabinetId: c.id, partId: p.id })}
        >
          Smazat
        </Act>
      </div>
      <ProfileTiles list={profileItems(s.model, any)} now={p.profileId} on={set} />
    </div>
  );
}

/** Pole lišty podle toho, zda obchází korpus, nebo má nakreslenou dráhu (klíč s rovinou: Zpět ji vrátí). */
export const PartFields = ({ x, p }: { x: MenuCtx; p: CabinetProfilePart }) =>
  sidesOf(x.c, p) ? (
    <AroundFields x={x} p={p} />
  ) : (
    <DrawnFields key={`${p.id}:${p.plane ?? 'plan'}`} x={x} p={p} />
  );

/** Nová lišta: začne po čele a hned se otevře kresba její dráhy (jeden krok Zpět). */
function NewPart({ x }: { x: MenuCtx }) {
  const { s, c } = x;
  const [plane, setPlane] = useState<PartPlane>('front');
  const [profile, setProfile] = useState<ProfileChoice>({ template: 'sokl-tvarovany' });
  const list = profileItems(s.model, any).map((p) => ({ ...p, own: true }));
  const key = 'template' in profile ? profile.template : profile.profileId;
  const add = () => {
    const mark = s.editor.mark();
    const r = s.run('cabinet.addProfilePart', {
      ...{ cabinetId: c.id, sides: ['front'], name: 'lišta' },
      ...profile,
    });
    const id = r.ok ? r.created[0] : undefined;
    if (!id) return;
    editProfilePath(s, c.id, id, plane === 'plan' ? undefined : plane, () =>
      s.editor.squash(mark, 'Profil po dráze'),
    );
    s.changed();
  };
  return (
    <Section title="Nový profil">
      <div class="cm-dnes">
        <ProfileTiles
          list={list}
          now={list.some((p) => p.key === key) ? key : list[0]?.key}
          on={setProfile}
        />
        <Select
          label="Kreslit v rovině"
          testid="cm-part-plane"
          value={plane}
          items={PLANES}
          on={(v) => setPlane(v as PartPlane)}
        />
        <Act testid="cm-part-add" full run={add}>
          Nakreslit dráhu
        </Act>
        <Note>Otevře se Editor 2D: čáry, oblouky i křivka v jednom tahu.</Note>
      </div>
    </Section>
  );
}

export const PathPage = ({ x }: { x: MenuCtx }) => (
  <>
    <NewPart key={x.c.id} x={x} />
    {ownParts(x.c).map((p) => (
      <Section key={p.id} title={p.name}>
        <PartFields x={x} p={p} />
      </Section>
    ))}
  </>
);
