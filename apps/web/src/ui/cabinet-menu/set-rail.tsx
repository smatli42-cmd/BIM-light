// Nastavit tyč (maketa): profil obrázkem skutečného řezu, pevná nebo výsuvná, výška od spodku i od podlahy. Klik na řez
// tyč hned změní v pohledu, řezu i ve 3D.
import { cabinetBox, railOf, railRef, type CabinetRail } from '@bim-light/core';
import { pickedBoardsOf } from '../../session/cabinet-board.ts';
import { editProfile } from '../../session/profile.ts';
import { railsWith } from '../cabinet-editor/rail-drag.ts';
import { Num } from '../cabinet-panel/fields.tsx';
import type { MenuCtx } from './ctx.ts';
import { Fixed } from './fixed.tsx';
import { FnTile } from './groups/look.tsx';
import { isBar, profileItems, ProfileTiles } from './groups/profile-tiles.tsx';
import { Act, Grid, Note, Section, Tile } from './parts.tsx';

/** Řezy z knihovny: šablona (null = výchozí ovál bez profilu), název, míra a obrázek. */
const SECTIONS: readonly (readonly [string | null, string, string, string])[] = [
  [null, 'Ovál', '30 × 15', 'rez_oval'],
  ['round-25', 'Kruh plný', 'ø 25', 'rez_kruh'],
  ['tube-25', 'Trubka', 'ø 25 × 1,5', 'rez_trubka'],
  ['rhs-30x15', 'Jekl', '30 × 15 × 1,5', 'rez_jekl'],
];

/** Šablona dnešního řezu; vlastní profil má svoje id, výchozí ovál null. */
const sectionKey = ({ s }: MenuCtx, r: CabinetRail) =>
  r.profile ? (s.model.profiles[r.profile.id]?.source?.itemId ?? r.profile.id) : null;
const known = (x: MenuCtx, r: CabinetRail) => SECTIONS.some(([t]) => t === sectionKey(x, r));

/** Tyče přihrádky, vybraná s jinými hodnotami. */
function change({ s, c }: MenuCtx, r: CabinetRail, patch: Record<string, unknown>) {
  const x = railsWith(s, c.id, r.id, r.z);
  const rails = x.rails.map((t) => (t.id === r.railId ? { ...clean(t), ...patch } : clean(t)));
  return s.run('cabinet.setRails', { ...x, rails }).ok;
}
/** Uložená tyč jako vstup příkazu (kopie profilu do něj nepatří, drží ho id). */
const clean = (t: { id: string; kind: string; z?: number }) => ({
  ...{ id: t.id, kind: t.kind },
  ...(t.z !== undefined && t.kind === 'fixed' && { z: t.z }),
});

/** Vlastní profil: dosavadní se otevře v Editoru 2D, výchozí ovál se nejdřív stane profilem projektu. */
function draw(x: MenuCtx, r: CabinetRail) {
  const { s } = x;
  if (r.profile && !known(x, r)) return editProfile(s, r.profile.id);
  const mark = s.editor.mark();
  const made = s.run('profile.create', { template: 'oval-30x15', name: 'Vlastní profil tyče' });
  const id = made.ok ? made.created[0] : undefined;
  if (!id || !change(x, r, { profileId: id })) return s.editor.rollback(mark);
  editProfile(s, id, () => s.editor.squash(mark, 'Vlastní profil tyče'));
  s.changed();
}

function Sections({ x, r }: { x: MenuCtx; r: CabinetRail }) {
  const key = sectionKey(x, r);
  const listed = known(x, r);
  return (
    <Section title="Profil">
      <Grid>
        {SECTIONS.map(([template, name, note, pic]) => (
          <Tile
            key={pic}
            testid={`cm-rail-${template ?? 'oval'}`}
            name={name}
            note={note}
            pic={pic}
            on={key === template}
            run={() => change(x, r, template ? { template } : { profileId: null })}
          />
        ))}
        <Tile
          testid="cm-rail-own"
          name="Vlastní"
          note={listed ? 'nakreslit' : (r.profile?.name ?? 'nakreslit')}
          pic="rez_vlastni"
          on={!listed}
          run={() => draw(x, r)}
        />
      </Grid>
      {r.profile && (
        <div class="cm-tlac">
          <Act testid="cm-rail-edit" run={() => r.profile && editProfile(x.s, r.profile.id)}>
            Upravit v Editoru 2D
          </Act>
        </div>
      )}
    </Section>
  );
}

/** Další profily projektu, které jdou na tyč (třeba vlastní řez z jiné skříně). */
function OwnSections({ x, r }: { x: MenuCtx; r: CabinetRail }) {
  const listed = new Set(SECTIONS.map(([t]) => t));
  const list = profileItems(x.s.model, isBar).filter(
    (p) => p.own && !listed.has(x.s.model.profiles[p.key]?.source?.itemId ?? ''),
  );
  if (!list.length) return null;
  return (
    <Section title="Profily v projektu">
      <ProfileTiles list={list} now={r.profile?.id} on={(p) => void change(x, r, { ...p })} />
    </Section>
  );
}

function Place({ x, r }: { x: MenuCtx; r: CabinetRail }) {
  const { c } = x;
  const set = (z: number) => void change(x, r, { z });
  const k = cabinetBox(c);
  const back = Math.round(k.y + k.dy - r.box.y - r.box.dy / 2);
  if (r.kind === 'pullout')
    return (
      <Section title="Poloha">
        <div class="cp-row3">
          <Fixed label="Od podlahy" value={Math.round(r.z + c.elevation)} />
          <Fixed label="Délka výsuvu" value={r.length} testid="cm-rail-length" />
        </div>
        <Note>Výsuvná tyč visí pod horní deskou přihrádky. Délku dá hloubka skříně.</Note>
      </Section>
    );
  return (
    <Section title="Poloha">
      <div class="cp-row3">
        <Num label="Od spodku" testid="cm-rail-z" of={r.id} value={Math.round(r.z)} on={set} />
        <Num
          label="Od podlahy"
          testid="cm-rail-floor"
          of={r.id}
          value={Math.round(r.z + c.elevation)}
          on={(v) => set(v - c.elevation)}
        />
        <Fixed label="Od zad" value={back} />
      </div>
      <Note>{`Osa tyče, délka ${r.length} mm. Výšku změníte i tahem v kresbě.`}</Note>
    </Section>
  );
}

export function SetRail({ x }: { x: MenuCtx }) {
  const r = railOf(x.c, pickedBoardsOf(x.c.id)[0] ?? '');
  if (!r) return null;
  const others = railsWith(x.s, x.c.id, r.id, null).rails.length;
  const kind = (k: 'fixed' | 'pullout') => change(x, r, { kind: k });
  return (
    <div class="cm-dnes" data-testid="cm-set-rail">
      {r.kind === 'fixed' && <Sections x={x} r={r} />}
      {r.kind === 'fixed' && <OwnSections x={x} r={r} />}
      <Section title="Druh">
        <Grid>
          <FnTile id="tyc" on={r.kind === 'fixed'} run={() => kind('fixed')} />
          <FnTile id="tycV" on={r.kind === 'pullout'} run={() => kind('pullout')} />
        </Grid>
      </Section>
      <Place x={x} r={r} />
      {others === 0 && r.kind === 'fixed' && (
        <div class="cm-tlac">
          <Act
            testid="cm-rail-second"
            run={() =>
              x.s.run('cabinet.setRails', {
                ...{ cabinetId: x.c.id, path: railRef(r.id).path },
                rails: [{ id: r.railId, kind: 'fixed', z: r.z }, { kind: 'fixed' }],
              })
            }
          >
            Přidat druhou tyč pod ni
          </Act>
        </div>
      )}
    </div>
  );
}
