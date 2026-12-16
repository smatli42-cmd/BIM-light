// Kontrola obrysu profilu v panelu Blok okna Editoru 2D (ED5, Rozhodl Code 50, 51): ✓ uzavřený obrys s rozměrem
// a počtem otvorů, nebo hlášky s místem (červené kroužky na plátně). Hotovo profil použije; s chybou zůstane
// okno otevřené a nabídne Zavřít bez použití (profil zůstane v předchozím tvaru, kresba se uloží).
import {
  contourBox,
  outlineBlockOwner,
  pathBlockOwner,
  bentBlockOwner,
  PLANE_NAMES,
  profileOfBlock,
  type Block2D,
  type CabinetProfilePart,
} from '@bim-light/core';
import { liveProfileCheck } from '../../session/profile-check.ts';
import type { Session } from '../../session/session.ts';

const mm = (v: number) => String(Math.round(v * 10) / 10).replace('.', ',');

export function ProfileCheck({ s, b }: { s: Session; b: Block2D }) {
  const p = profileOfBlock(s.model, b.id);
  const o = p ? null : outlineBlockOwner(s.model, b.id);
  const lista = p || o ? null : pathBlockOwner(s.model, b.id);
  // Dráha ohýbané desky (A3d) se kontroluje stejně jako dráha lišty.
  const bent = p || o || lista ? null : bentBlockOwner(s.model, b.id);
  const w = lista ?? (bent && { part: { name: bent.board.name, plane: 'plan' as const } });
  const r = liveProfileCheck(s.model, b.id);
  if ((!p && !o && !w) || !r) return null;
  if (!r.ok)
    return (
      <div class="ed5-check bad" data-testid="profile-check">
        <strong>{w ? 'Dráha lišty má chybu' : o ? 'Obrys dílce má chybu' : 'Obrys profilu má chybu'}</strong>
        <ul class="plain-list">
          {r.issues.map((i, k) => (
            <li key={k} data-testid="profile-issue">
              {i.message}
            </li>
          ))}
        </ul>
        <p class="muted">
          {w
            ? 'Lišta si zatím nechá předchozí dráhu.'
            : o
              ? 'Dílec si zatím nechá předchozí tvar.'
              : 'Profil se zatím nepoužije; tyče a dílce mají jeho předchozí tvar.'}
        </p>
      </div>
    );
  if ('path' in r) return <PathOk closed={r.path.closed} segs={r.path.bulges.length} part={w?.part} />;
  const box = contourBox(r.contour);
  const holes = r.contour.holes?.length ?? 0;
  return (
    <div class="ed5-check ok" data-testid="profile-check">
      ✓ Uzavřený obrys {mm(box.x1 - box.x0)} × {mm(box.y1 - box.y0)} mm
      {holes ? `, otvory: ${holes}` : ''}
      <p class="muted">
        {o
          ? `Obrys dílce ${o.board.name}: Hotovo ho uloží; řez, pohled, 3D i výpis se přepočítají.`
          : 'Kóty v profilu jsou řídicí: přepiš číslo (dvojklik, DV) a tvar se protáhne. Hotovo profil použije.'}
      </p>
    </div>
  );
}

/** ✓ dráha lišty (A3b): otevřená / uzavřená, počet úseků, rovina. */
function PathOk(p: {
  closed: boolean;
  segs: number;
  part: Pick<CabinetProfilePart, 'name' | 'plane'> | undefined;
}) {
  return (
    <div class="ed5-check ok" data-testid="profile-check">
      ✓ {p.closed ? 'Uzavřená' : 'Otevřená'} dráha, úseků {p.segs}
      <p class="muted">
        Dráha lišty {p.part?.name} v rovině {PLANE_NAMES[p.part?.plane ?? 'plan']} (x doprava, y nahoru v
        pohledu na rovinu): Hotovo ji uloží; profil se táhne kolmo k dráze, po oblouku a křivce plynule, v
        ostrém lomu pokos.
      </p>
    </div>
  );
}
