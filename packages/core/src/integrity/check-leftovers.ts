// Celistvost – neškodné zbytky (varování): odkaz na smazaný prvek, bez kterého záznam dál funguje. Značka původu
// (schodiště, které kótu vytvořilo; kresba, ze které je obrys stupně) nebo vazba, po jejímž zániku platí uložený
// bod či text. Chyba to není – podle chyb se kopie mezi podlažími a projekty odmítá (transform/storey-relink.ts).
import type { Id } from '../ids/index.ts';
import { faceOf } from '../item/mount-types.ts';
import { tableStyles } from '../table-style/resolve.ts';
import { each, type Report } from './report.ts';

export function checkLeftovers(r: Report, anyId: ReadonlySet<Id>): void {
  const styles = new Set(tableStyles(r.model).map((s) => s.id));
  each(r, 'schedules', (s, o) => {
    // Styl, který projekt nemá: výkaz se kreslí výchozím vzhledem.
    if (s.look) r.stale(o, 'look.styleId', s.look.styleId, styles);
    s.filter.cabinetIds?.forEach((id, i) => r.stale(o, `filter.cabinetIds[${i}]`, id, anyId));
    s.filter.roomIds?.forEach((id, i) => r.stale(o, `filter.roomIds[${i}]`, id, anyId));
  });
  each(r, 'dimensions', (d, o) => d.generatorId && r.stale(o, 'generatorId', d.generatorId, anyId));
  each(r, 'planLevelDims', (d, o) => {
    if (d.generatorId) r.stale(o, 'generatorId', d.generatorId, anyId);
    if (d.anchor) r.stale(o, 'anchor.wallId', d.anchor.wallId, anyId);
  });
  each(r, 'drafts', ({ shape }, o) => {
    if (shape.kind === 'label' && shape.link) r.stale(o, 'shape.link.elementId', shape.link.elementId, anyId);
    if (shape.kind === 'dim')
      shape.refs?.forEach((x, i) => {
        if (x && 'draftId' in x) r.stale(o, `shape.refs[${i}].draftId`, x.draftId, anyId);
      });
  });
  each(r, 'stairs', (s, o) => {
    for (const [n, step] of Object.entries(s.steps))
      if (step.shapeId) r.stale(o, `steps.${n}.shapeId`, step.shapeId, anyId);
  });
  each(r, 'blocks', (b, o) => b.itemSymbol && r.stale(o, 'itemSymbol.typeId', b.itemSymbol.typeId, anyId));
  each(r, 'items', (it, o) => {
    const host = faceOf(it)?.host;
    if (host && 'cabinet' in host && host.cabinet) r.stale(o, 'mount.host.cabinet', host.cabinet, anyId);
  });
}
