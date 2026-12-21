// Zarovnání korpusů v sestavě (standard-skici-nabytek 7.2 pravidlo 2): skříň bez čel stojí korpusem v líci čel,
// takže vyčnívá před korpusy sousedů o tloušťku čela. Při vložení do sestavy se korpus zkrátí a posune dozadu,
// aby líc i záda korpusu seděly se sousedem s čely. Posun se provede jen když skříň stojí lícem i zády shodně
// se sousedem (ruční odsazení se nemění; opakované volání je neškodné).
import { hasFront } from '../cabinet/front-grid.ts';
import { rebuildCabinet } from '../cabinet/spaces.ts';
import type { Cabinet } from '../cabinet/types.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';

const EPS = 0.5;
const rad = (c: Cabinet) => (c.angle * Math.PI) / 180;
/** Souřadnice líce (osa y skříně, dozadu) v rovině sousedů: kolmý průmět polohy na osu y natočení `a`. */
const along = (c: Cabinet, a: number) => -c.position.x * Math.sin(a) + c.position.y * Math.cos(a);

const fronted = (c: Cabinet) =>
  c.kind !== 'table' && !!c.corpus && !!c.spaces && !c.sliding && hasFront(c.spaces);
const bare = (c: Cabinet) =>
  c.kind !== 'table' && !!c.corpus && !!c.spaces && !c.sliding && !c.fronts && !hasFront(c.spaces);

/** Skříně `ids` bez čel zarovná korpusem se sousedem s čely (stejné natočení, stejný líc i záda). */
export function alignBareCorpus(m: Model, ids: readonly Id[], neighbours: readonly Id[]): Model {
  const refs = neighbours.map((id) => m.cabinets[id]).filter((c): c is Cabinet => !!c && fronted(c));
  let out = m;
  for (const id of ids) {
    const c = m.cabinets[id];
    if (!c || !c.corpus || !c.spaces || !bare(c)) continue;
    const corpus0 = c.corpus;
    const a = rad(c);
    const ref = refs.find(
      (r) =>
        r.id !== id &&
        r.corpus &&
        Math.abs(r.angle - c.angle) < 0.01 &&
        Math.abs(along(r, a) - along(c, a)) < EPS &&
        Math.abs(r.corpus.depth - corpus0.depth) < EPS,
    );
    const t = ref?.roles['door']?.thickness;
    if (!t || c.corpus.depth - t < 50) continue;
    const corpus = { ...c.corpus, depth: c.corpus.depth - t };
    const moved = {
      ...rebuildCabinet(c, corpus, c.spaces),
      position: { x: c.position.x - t * Math.sin(a), y: c.position.y + t * Math.cos(a) },
    };
    out = { ...out, cabinets: { ...out.cabinets, [id]: moved } };
  }
  return out;
}
