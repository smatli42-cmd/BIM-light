// Kontrola obrysu profilu v panelu Blok okna Editoru 2D (ED5, Rozhodl Code 46, 47): ✓ uzavřený obrys s rozměrem
// a počtem otvorů, nebo hlášky s místem (červené kroužky na plátně). Hotovo profil použije; s chybou zůstane
// okno otevřené a nabídne Zavřít bez použití (profil zůstane v předchozím tvaru, kresba se uloží).
import { contourBox, profileOfBlock, type Block2D } from '@bim-light/core';
import { liveProfileCheck } from '../../session/profile-check.ts';
import type { Session } from '../../session/session.ts';

const mm = (v: number) => String(Math.round(v * 10) / 10).replace('.', ',');

export function ProfileCheck({ s, b }: { s: Session; b: Block2D }) {
  const p = profileOfBlock(s.model, b.id);
  const r = liveProfileCheck(s.model, b.id);
  if (!p || !r) return null;
  if (!r.ok)
    return (
      <div class="ed5-check bad" data-testid="profile-check">
        <strong>Obrys profilu má chybu</strong>
        <ul class="plain-list">
          {r.issues.map((i, k) => (
            <li key={k} data-testid="profile-issue">
              {i.message}
            </li>
          ))}
        </ul>
        <p class="muted">Profil se zatím nepoužije; tyče a dílce mají jeho předchozí tvar.</p>
      </div>
    );
  const box = contourBox(r.contour);
  const holes = r.contour.holes?.length ?? 0;
  return (
    <div class="ed5-check ok" data-testid="profile-check">
      ✓ Uzavřený obrys {mm(box.x1 - box.x0)} × {mm(box.y1 - box.y0)} mm
      {holes ? `, otvory: ${holes}` : ''}
      <p class="muted">
        Kóty v profilu jsou řídicí: přepiš číslo (dvojklik, DV) a tvar se protáhne. Hotovo profil použije.
      </p>
    </div>
  );
}
