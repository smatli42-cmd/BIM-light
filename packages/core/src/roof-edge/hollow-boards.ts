// Čelo dutého bedněného okapu (roof-overhang/hollow.ts, navrh-podkrovi-detaily 3): na okapu rovné prkno od spodku
// podhledu pod krytinu. Na štítové hraně (bok vikýře) jde prkno ve sklonu a v délce dutiny sahá dolů ke spodku
// podhledu, aby dutinu z boku zavřelo. Střecha, která na štítu čelo nemá, dostane v boku jen tenhle kus.
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { hollowEave, hollowLevels } from '../roof-overhang/hollow.ts';
import type { RoofLine } from '../roof/lines.ts';
import type { RoofGeometry } from '../roof/planes.ts';
import type { Fascia, Roof } from '../roof/types.ts';

/** Kus prkna: část hrany a průřezy (s ven, dz od hrany) na jejím začátku a konci. */
export interface BoardPart {
  readonly line: RoofLine;
  readonly sections: readonly [Vec2[], Vec2[]];
  readonly materialId: string;
  /** Rozvinutá šířka čela (mm) do výkazu; kus typového prkna ji nemá. */
  readonly girth?: number;
}

const rect = (t: number, lo: number, hi: number): Vec2[] => [
  { x: 0, y: lo },
  { x: t, y: lo },
  { x: t, y: hi },
  { x: 0, y: hi },
];

const mix = (l: RoofLine, t: number) => ({
  x: l.a.x + (l.b.x - l.a.x) * t,
  y: l.a.y + (l.b.y - l.a.y) * t,
  z: l.a.z + (l.b.z - l.a.z) * t,
});

/**
 * Prkna jedné hrany u střechy s dutým okapem; null = hrana se dutého okapu netýká (platí prkno typu). `board` = prkno
 * typu na této hraně a výška podbití pod ním.
 */
export function hollowBoards(
  model: Model,
  roof: Roof,
  geo: RoofGeometry,
  line: RoofLine,
  board: { readonly fascia: Fascia | null; readonly soffit: number },
): BoardPart[] | null {
  const h = hollowEave(model, roof);
  const plane = line.planes[0] as number;
  const own = geo.edges[plane];
  const v = h && hollowLevels(model, roof, h, plane, geo);
  if (!h || !v || !own) return null;
  const t = h.thickness;
  const hollow = { materialId: h.materialId };
  if (line.kind === 'eave') {
    const s = rect(t, v.bottom - line.a.z, v.top - line.a.z);
    return [{ ...hollow, line, sections: [s, s], girth: Math.round(v.top - v.bottom) }];
  }
  // Zadní hrana vikýře napojená na hlavní střechu čelo nemá.
  const back = roof.joinRoof && geo.edges[roof.joinRoof.edge];
  const mid = mix(line, 0.5);
  if (back && Math.abs(back.n.x * mid.x + back.n.y * mid.y - back.c + back.overhang) < 1) return [];
  // Průřez ve sklonu: čelo vikýře, prkno typu, nebo nic.
  const f = board.fascia;
  const n = geo.planes.find((p) => p.edge === plane)?.normal.z ?? 1;
  const look = h.sides
    ? { ...hollow, t, lo: -t / n, hi: v.rise, girth: Math.round(v.rise * n + t) }
    : { materialId: f?.materialId ?? h.materialId, t: f?.thickness ?? t, lo: -board.soffit, hi: v.rise };
  const top = !h.sides && f ? f.height - board.soffit : look.hi;
  const slope = h.sides || f;
  const { t: thick, lo, hi: _hi, ...rest } = look;
  // Vzdálenost od líce fasády ven: dutina je tam, kde je kladná.
  const out = (p: Vec2) => own.c - v.face - (own.n.x * p.x + own.n.y * p.y);
  const [da, db] = [out(line.a), out(line.b)];
  const part = (l: RoofLine, box: boolean): BoardPart => {
    const s = (z: number) => rect(thick, box ? v.bottom - z : lo, top);
    return { ...rest, line: l, sections: [s(l.a.z), s(l.b.z)] };
  };
  if (da <= 1 && db <= 1) return slope ? [part(line, false)] : [];
  if (da >= -1 && db >= -1) return [part(line, true)];
  const q = mix(line, da / (da - db));
  const [first, last] = [
    { ...line, b: q },
    { ...line, a: q },
  ];
  return [
    ...(da > 0 || slope ? [part(first, da > 0)] : []),
    ...(db > 0 || slope ? [part(last, db > 0)] : []),
  ];
}
