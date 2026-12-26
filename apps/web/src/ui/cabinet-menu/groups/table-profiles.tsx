// Profily podnože stolu s průřezem: výběr z projektu a knihovny (stránka „Jiný…“ i Nastavit nohu a lub); vybraný jde
// upravit v Editoru 2D.
import {
  profileContour,
  PROFILE_TEMPLATES,
  ringPolygon,
  shapeContour,
  type Id,
  type Model,
} from '@bim-light/core';
import { useState } from 'preact/hooks';
import { editProfile, newProfile } from '../../../session/profile.ts';
import type { Session } from '../../../session/session.ts';
import type { MenuCtx } from '../ctx.ts';
import { Act, Grid, Section, Tile } from '../parts.tsx';

const [W, H] = [76, 60];
type Contour = ReturnType<typeof profileContour>;

/** Průřez profilu do dlaždice. */
function ProfilePic({ contour }: { contour: Contour }) {
  const rings = [contour, ...(contour.holes ?? [])].map(ringPolygon);
  const pts = rings.flat();
  if (!pts.length) return <svg class="cm-pic" viewBox={`0 0 ${W} ${H}`} aria-hidden="true" />;
  const [x0, x1] = [Math.min(...pts.map((p) => p.x)), Math.max(...pts.map((p) => p.x))];
  const [y0, y1] = [Math.min(...pts.map((p) => p.y)), Math.max(...pts.map((p) => p.y))];
  const k = Math.min(50 / Math.max(x1 - x0, 1), 46 / Math.max(y1 - y0, 1));
  const at = (p: { x: number; y: number }) =>
    `${(W / 2 + (p.x - (x0 + x1) / 2) * k).toFixed(1)} ${(H / 2 - (p.y - (y0 + y1) / 2) * k).toFixed(1)}`;
  return (
    <svg class="cm-pic" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
      <path class="nf" fill-rule="evenodd" d={rings.map((r) => `M${r.map(at).join('L')}Z`).join('')} />
    </svg>
  );
}

/** Profily hran, soklů a vlysů na nohu stolu nejsou. */
const NOT_LEG = /^(hrana|sokl|vlys|pulkulata)/;

/** Vybraný profil: z projektu id, z knihovny klíč šablony (vstup příkazů stolu). */
export type ProfileChoice = { readonly profileId: Id } | { readonly template: string };

interface Choice {
  readonly key: string;
  readonly name: string;
  readonly contour: Contour;
  readonly own: boolean;
  readonly give: ProfileChoice;
}

/** Profily projektu a pak ty z knihovny, které v něm nejsou. */
function choices(m: Model): Choice[] {
  const own = Object.values(m.profiles).filter((p) => !NOT_LEG.test(p.source?.itemId ?? ''));
  const have = new Set(own.map((p) => p.source?.itemId));
  const lib = PROFILE_TEMPLATES.filter((t) => !NOT_LEG.test(t.key) && !have.has(t.key));
  return [
    ...own.map((p) => ({
      ...{ key: p.id, name: p.name, contour: profileContour(p), own: true },
      give: { profileId: p.id },
    })),
    ...lib.map((t) => ({
      ...{ key: t.key, name: t.name, own: false, give: { template: t.key } },
      contour: t.shape.kind === 'drawn' ? t.shape.contour : shapeContour(t.shape),
    })),
  ];
}

interface Pick {
  readonly now: Id | null | undefined;
  readonly on: (p: ProfileChoice) => void;
}

const Tiles = ({ list, now, on }: Pick & { list: readonly Choice[] }) => (
  <Grid>
    {list.map((p) => (
      <Tile
        key={p.key}
        testid={`cm-profile-${p.key}`}
        name={p.name}
        pic={<ProfilePic contour={p.contour} />}
        {...(p.own && { on: p.key === now })}
        run={() => on(p.give)}
      />
    ))}
  </Grid>
);

const Edit = ({ s, now }: { s: Session; now: Id | null | undefined }) => (
  <div class="cm-tlac">
    {now && (
      <Act testid="cm-profile-edit" run={() => editProfile(s, now)}>
        Upravit v Editoru 2D
      </Act>
    )}
    <Act testid="cm-profile-new" run={() => newProfile(s)}>
      Nakreslit nový
    </Act>
  </div>
);

/** Všechny profily projektu a šablony; vybraný jde upravit v Editoru 2D. */
export function BaseProfiles({ x }: { x: MenuCtx }) {
  const { s, c } = x;
  const now = c.table?.profileId;
  const all = choices(s.model);
  const on = (p: ProfileChoice) => s.run('cabinet.setTable', { cabinetId: c.id, ...p });
  const lib = all.filter((p) => !p.own);
  return (
    <>
      <Section title="V projektu">
        <Tiles list={all.filter((p) => p.own)} now={now} on={on} />
      </Section>
      {lib.length > 0 && (
        <Section title="Z knihovny">
          <Tiles list={lib} now={now} on={on} />
        </Section>
      )}
      <Edit s={s} now={now} />
    </>
  );
}

/** Hranatá, kulatá a dřevěná noha: ukážou se hned, ostatní až s celou knihovnou. */
const COMMON = ['rhs-40x40', 'tube-80x3', 'hranol-60x60'];

/** Profil nohy nebo lubu: vybraný a nejčastější, Celá knihovna ukáže všechny. */
export function BarProfiles({ s, now, on }: Pick & { s: Session }) {
  const [open, setOpen] = useState(false);
  const all = choices(s.model);
  const rank = (p: Choice) => {
    const at = COMMON.indexOf(p.own ? (s.model.profiles[p.key]?.source?.itemId ?? '') : p.key);
    return p.key === now ? 0 : at + 1 || Infinity;
  };
  const few = all.filter((p) => rank(p) < Infinity).sort((a, b) => rank(a) - rank(b));
  return (
    <Section title="Profil">
      <Tiles list={open ? all : few} now={now} on={on} />
      <div class="cm-tlac">
        <Act testid="cm-profile-all" on={open} run={() => setOpen(!open)}>
          {open ? 'Jen nejčastější' : `Celá knihovna (${all.length})`}
        </Act>
      </div>
      {open && <Edit s={s} now={now} />}
    </Section>
  );
}
