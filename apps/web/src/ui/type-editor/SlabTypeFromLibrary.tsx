// Editor typu desky – „Ze vzoru“ (plocha-strecha P4, akceptační list 1): načte vzor skladby ploché střechy
// z knihovny (základ 21, kopie s odkazem na knihovnu) příkazem slabType.load a otevře ho. Vzor, který už
// v projektu je, nabídka ukáže zašedle. Jen za přepínačem plocha-strecha-p4.
import { FLAT_ROOF_LIBRARY, FLAT_ROOF_LIBRARY_ID } from '@bim-light/core';
import type { Session } from '../../session/session.ts';

export function SlabTypeFromLibrary({ s }: { s: Session }) {
  const loaded = new Set(
    Object.values(s.model.slabTypes)
      .filter((t) => t.source?.libraryId === FLAT_ROOF_LIBRARY_ID)
      .map((t) => t.source?.itemId),
  );
  const load = (key: string) => {
    const r = s.run('slabType.load', { key });
    if (!r.ok || !r.created[0]) return;
    s.typeEditor = r.created[0];
    s.changed();
  };
  return (
    <label title="Načte vzor skladby ploché střechy z knihovny jako nový typ desky">
      Ze vzoru{' '}
      <select data-testid="slab-type-from-library" value="" onChange={(e) => load(e.currentTarget.value)}>
        <option value="">plochá střecha…</option>
        {FLAT_ROOF_LIBRARY.map((t) => (
          <option key={t.key} value={t.key} disabled={loaded.has(t.key)}>
            {t.mark} {t.name}
          </option>
        ))}
      </select>
    </label>
  );
}
