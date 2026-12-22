// Údaje typu trámu, které se nikam neukládají (docs/maketa-editor-typu-ostatni.md 2.4): hmotnost na metr, pevnostní
// třída z materiálu, třída IFC a popis do výpisu. Stejně je čte editor typů, dotaz beamType.list a IFC.
import type { Material } from '../material/types.ts';
import type { Model } from '../model/types.ts';
import { profileArea, profileLabel } from './profile.ts';
import { BEAM_IFC, type BeamIfcClass, type BeamRole, type BeamType } from './types.ts';

/** Hmotnost na metr (kg/m) z plochy průřezu a objemové hmotnosti materiálu; materiál ji nemá = null. */
export function beamTypeMass(m: Model, t: BeamType): number | null {
  const density = m.materials[t.materialId]?.density ?? null;
  return density === null ? null : (profileArea(t.profile, t.width, t.height) / 1e6) * density;
}

/** Pevnostní třída v názvu nebo poznámce materiálu: dřevo C24, GL28h, D30, ocel S235 (jinak null). */
export function strengthClass(m: Pick<Material, 'name' | 'note'> | undefined): string | null {
  const find = (text: string | undefined) => /\b(?:GL\d{2}[ch]?|[CDS]\d{2,3})\b/.exec(text ?? '')?.[0];
  return find(m?.name) ?? find(m?.note) ?? null;
}

/** Materiály projektu stejné kategorie s pevnostní třídou: volba třídy = volba materiálu. */
export function strengthChoices(m: Model, materialId: string): { id: string; strength: string }[] {
  const own = m.materials[materialId];
  const seen = new Map<string, string>();
  for (const x of own ? [own, ...Object.values(m.materials)] : []) {
    const strength = x.category === own?.category ? strengthClass(x) : null;
    if (strength && !seen.has(strength)) seen.set(strength, x.id);
  }
  return [...seen]
    .map(([strength, id]) => ({ id, strength }))
    .sort((a, b) => a.strength.localeCompare(b.strength, 'cs', { numeric: true }));
}

const PREDEFINED: Readonly<Record<BeamIfcClass, string>> = {
  IfcBeam: 'BEAM',
  IfcMember: 'MEMBER',
  IfcColumn: 'COLUMN',
};

/** Třída IFC trámu: podle typu, bez ní podle prvku krovu. */
export function beamIfc(role: BeamRole, t: Pick<BeamType, 'ifcClass'> | undefined) {
  const byRole = BEAM_IFC[role];
  if (!t?.ifcClass || t.ifcClass === byRole.ifcClass) return byRole;
  return { ifcClass: t.ifcClass, predefined: PREDEFINED[t.ifcClass] };
}

/** Popis typu do výpisu: zadaný, jinak název a průřez („Krokev 80/160“). */
export function beamDescription(t: BeamType): string {
  if (t.description) return t.description;
  const section = profileLabel(t.profile, t.width, t.height);
  return t.name.includes(section) || t.profile.kind !== 'rect' ? t.name : `${t.name} ${section}`;
}
