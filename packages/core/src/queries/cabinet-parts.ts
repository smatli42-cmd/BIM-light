// Seznam dílců skříně (nábytek N1b): pozice, název, materiál, dekor, hrana, rozměry přířezu, počet a ořez
// šikminou – stejné řádky jako tabulka v info boxu (základ 15: AI vidí totéž co UI).
import { slidingClashes } from '../appliance/sliding-clash.ts';
import { allCabinets } from '../cabinet/draw-view.ts';
import { cabinetFittings, cabinetHandles } from '../cabinet/handles.ts';
import { cabinetParts } from '../cabinet/parts.ts';
import { slidingFacts } from '../cabinet/sliding-check.ts';
import { slidingTracks } from '../cabinet/sliding-tracks.ts';
import type { Cabinet } from '../cabinet/types.ts';
import { S } from '../commands/schema.ts';
import type { Model } from '../model/types.ts';
import { allWorktops, worktopGeometry } from '../worktop/geometry.ts';
import { defineQuery } from './types.ts';

/** Míry posuvných dveří i s upozorněním na spotřebič, do kterého by křídla narazila. */
function slidingWithNotes(m: Model, c: Cabinet) {
  const facts = slidingFacts(c);
  return facts && { ...facts, notes: [...facts.notes, ...slidingClashes(m, c)] };
}

export const cabinetPartsQuery = defineQuery<{ cabinetId?: string; storeyId?: string }, unknown>({
  name: 'cabinet.parts',
  label: 'Seznam dílců skříně',
  description:
    'Seznam dílců skříní pro výrobu: pro každou skříň (id, mark, name) řádky position, name, role, ' +
    'material, decor, edge, length × width × thickness (přířez, mm), count (stejné dílce sečtené; ruční dílce jen se shodným názvem), clipped ' +
    '(dílec seříznutý šikminou střechy; note uvádí čistou míru „po seříznutí 2000/1500 × 550 mm“, u šikmé hrany delší/kratší strana) a boardIds; fittings = kování (úchytky, závěsy, výsuvy, kolejnice a vozíky posuvných dveří: name, kind, length, count); ' +
    'worktops = pracovní desky přes skříň (id, mark, name, material, thickness, shared = skříně desky, pieces = kusy přířezu; společná deska je u každé její skříně); handles = úchytky po čelech (frontId, kind, typeId = typ předmětu úchytky – null u tlačného otvírače, box = kvádr v lokální soustavě skříně: x, y, z, dx, dy, dz); ' +
    'tracks = pojezdy posuvných dveří (id track:bottom / track:top, where, carrier = nosná, box = obal jako u úchytek, profiles = průřezy jednotlivých profilů v hloubce y a výšce z); ' +
    'sliding = použité míry posuvných dveří (system kování, gap mezera mezi křídly v hloubce, setback odsazení, topRail a bottomRail šířka × výška, overlap překrytí na šířku, wing křídlo, taken hloubka zabraná dveřmi, notes upozornění), null = bez nich.',
  group: 'Nábytek',
  params: S.object({ cabinetId: S.id, storeyId: S.id }, []),
  run: (m: Model, p) =>
    allCabinets(m)
      .filter((c) => (!p.cabinetId || c.id === p.cabinetId) && (!p.storeyId || c.storeyId === p.storeyId))
      .map((c) => ({
        id: c.id,
        mark: c.mark,
        name: c.name,
        parts: cabinetParts(m, c),
        fittings: cabinetFittings(c, m),
        worktops: allWorktops(m)
          .filter((w) => w.cabinetIds.includes(c.id))
          .map((w) => ({
            id: w.id,
            mark: w.mark,
            name: w.name,
            material: (w.materialId && m.materials[w.materialId]?.name) || '',
            thickness: w.thickness,
            shared: w.cabinetIds,
            pieces: worktopGeometry(m, w)?.pieces.map((pc) => ({ length: pc.length, width: pc.width })) ?? [],
          })),
        handles: cabinetHandles(c, m).map((h) => ({
          frontId: h.frontId,
          kind: h.kind,
          typeId: h.typeId,
          box: h.box,
        })),
        tracks: slidingTracks(c),
        sliding: slidingWithNotes(m, c),
      })),
});
