// Kování a průhyb polic skříní (nábytek E4b): seznam kování po dílcích (id, druh, hostitel, počet, poloha
// a kvádry položek) a rozpětí polic s hláškou průhybu – AI vidí totéž, co editor skříně (základ 15).
import { allCabinets } from '../cabinet/draw-view.ts';
import { fittingItemBoxes } from '../cabinet/custom-parts.ts';
import type { CabinetFitting } from '../cabinet/fittings.ts';
import { LED, ledBox, ledEdge } from '../cabinet/led.ts';
import { SHELF_SPANS, shelfSpans } from '../cabinet/spans.ts';
import type { Cabinet } from '../cabinet/types.ts';
import { fittingSide } from '../cabinet/fitting-side.ts';
import { S } from '../commands/schema.ts';
import type { Model } from '../model/types.ts';
import { defineQuery } from './types.ts';

/** Strana, na které kování opravdu leží (i výchozí a po otočení dílce); kolečka a nožky ji nemají. */
function sideOf(c: Cabinet, f: CabinetFitting) {
  const b = c.boards.find((x) => x.id === f.host);
  const side = b && fittingSide(c, b, f);
  return side ? { side } : {};
}

/** Skutečná hrana, mezery a délka LED pásku. */
function ledOf(c: Cabinet, f: CabinetFitting) {
  const b = f.kind === 'led' && c.boards.find((x) => x.id === f.host);
  if (!b) return {};
  const k = ledBox(c, b, f);
  const length = Math.round(Math.max(k.dx, k.dy, k.dz));
  return { edge: ledEdge(b, f), offset: f.offset ?? LED.offset, ends: f.ends ?? LED.ends, length };
}

export const cabinetFittingsQuery = defineQuery<{ cabinetId?: string }, unknown>({
  name: 'cabinet.fittings',
  label: 'Kování a průhyb polic',
  description:
    'Pro každou skříň (id, mark, name): fittings = kování na dílcích (id, kind bracket / pin / hook / ' +
    'hangerRail / mirrorClip / caster / foot / base = podnož / led = LED pásek / upholstery = čalounění, host = id dílce, count, x, z, spacing, ' +
    'length, side = strana desky (u konzole a trnů držená hrana police), u LED x / z = bod přihrádky, jen ve které vede (chybí = celá deska), edge = hrana, length = délka profilu, offset a ends = ' +
    'mezery, recessed = zapuštěný, u nohy a podnože z AI typeId; čalounění typeId, inset, cols, rows, gap, thickness, params; a items = kvádry položek v ' +
    'lokální soustavě skříně), spans = rozpětí vodorovných polic (boardId, span, limit, material, ok, ' +
    'message = hláška průhybu) a rules = platná tabulka rozpětí projektu (cabinet.setShelfSpans).',
  group: 'Nábytek',
  params: S.object({ cabinetId: S.id }, []),
  run: (m: Model, p) => ({
    rules: m.project.shelfSpans ?? SHELF_SPANS,
    cabinets: allCabinets(m)
      .filter((c) => !p.cabinetId || c.id === p.cabinetId)
      .map((c) => ({
        id: c.id,
        mark: c.mark,
        name: c.name,
        fittings: (c.fittings ?? []).map((f) => ({
          ...f,
          ...sideOf(c, f),
          ...ledOf(c, f),
          items: fittingItemBoxes(m, c, f),
        })),
        spans: shelfSpans(m, c),
      })),
  }),
});
