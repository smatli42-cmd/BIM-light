// Profily s průřezem jako dlaždice: z projektu a z knihovny šablon. Podnož stolu, lamely i profil po dráze mají stejné.
import {
  profileContour,
  PROFILE_TEMPLATES,
  ringPolygon,
  shapeContour,
  type Id,
  type Model,
} from '@bim-light/core';
import { Grid, Tile } from '../parts.tsx';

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

/** Vybraný profil: z projektu id, z knihovny klíč šablony (vstup příkazů). */
export type ProfileChoice = { readonly profileId: Id } | { readonly template: string };

export interface ProfileItem {
  readonly key: string;
  readonly name: string;
  readonly contour: Contour;
  readonly own: boolean;
  readonly give: ProfileChoice;
}

/** Na nohu ani tyč nejsou profily hran, soklů a vlysů; vlastní profil má klíč ''. */
export const isBar = (key: string) => !/^(hrana|sokl|vlys|pulkulata)/.test(key);

/** Profily projektu a pak ty z knihovny, které v něm nejsou; `fits` podle klíče šablony (vlastní profil má ''). */
export function profileItems(m: Model, fits: (key: string) => boolean): ProfileItem[] {
  const own = Object.values(m.profiles).filter((p) => fits(p.source?.itemId ?? ''));
  const have = new Set(own.map((p) => p.source?.itemId));
  const lib = PROFILE_TEMPLATES.filter((t) => fits(t.key) && !have.has(t.key));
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

export interface ProfilePick {
  readonly now: Id | null | undefined;
  readonly on: (p: ProfileChoice) => void;
}

export const ProfileTiles = ({ list, now, on }: ProfilePick & { list: readonly ProfileItem[] }) => (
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
