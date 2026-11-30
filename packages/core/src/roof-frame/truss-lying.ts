// Ležatá stolice v plných vazbách generátoru krovu (S4c, tesařská praxe – plná vazba ležaté stolice:
// šikmé sloupky, rozpěra, pásky, kleštiny): šikmý sloupek stojí na podlaze podkroví a skloněný ven podpírá
// středovou vaznici (spodní líc, zakončení „k prvku“); pásek v rovině vazby od sloupku k rozpěře pod
// hlavami sloupků. Rozpěru (role hambalek – vodorovný trám mezi hlavami) a dolní kleštiny přes celé
// rozpětí přidá trusses.ts. Sloupek, jehož pata by vyšla mimo krov, se vynechá.
import { DEFAULT_BEAM_TYPE } from '../beam/library.ts';
import { section, type MemberSpec } from './spec.ts';
import { at, pt, type Side, type TrussAt } from './truss-geom.ts';
import { trussSettings } from './truss-settings.ts';

const RAD = Math.PI / 180;

/** Šikmý sloupek a pásek k rozpěře na jedné straně vazby; null = sloupek se do krovu nevejde. */
export function lyingSide(c: TrussAt, s: Side): { post: MemberSpec; rest: MemberSpec[] } | null {
  const { ctx, q, key, e0, zp } = c;
  const t = trussSettings(ctx.s);
  const purlin = section(ctx, ctx.s.purlinTypeId);
  const tp = at(ctx, s.e, q, s.out, zp, 0);
  // Pata nesmí vyjít za krokev: kde spodní líc krokví klesne na výšku podlahy + šířka sloupku.
  const tEave = at(ctx, s.e, q, s.out, e0 + section(ctx, t.postTypeId).width, 0);
  if (tp === null || tEave === null) return null;
  const zHead = zp - purlin.height;
  const tFoot = tp + (zHead - e0) / Math.tan(t.lyingAngle * RAD);
  if (zHead <= e0 + 300 || tFoot >= tEave) return null;
  const pk = `${key}t${s.tag}`;
  const purlinKey = `ps${s.tag}${key.split('|')[0]}`;
  const post: MemberSpec = {
    key: pk,
    role: 'post',
    typeId: t.postTypeId,
    start: pt(q, s.out, tFoot, e0),
    end: pt(q, s.out, tp, zHead),
    vAlign: 'center',
    hAlign: 'center',
    startCut: { kind: 'horizontal' },
    endCut: { kind: 'to', key: purlinKey },
  };
  return { post, rest: lyingBrace(c, s, post) };
}

/** Pásek v rovině vazby od šikmého sloupku (spodní hrana ve výšce braceHeight) k rozpěře, úhel braceAngle. */
function lyingBrace(c: TrussAt, s: Side, post: MemberSpec): MemberSpec[] {
  const { ctx, q, key, e0, zp } = c;
  const t = trussSettings(ctx.s);
  if (!t.braces || !t.collarBeam) return [];
  const purlin = section(ctx, ctx.s.purlinTypeId);
  const zr = zp - purlin.height - section(ctx, DEFAULT_BEAM_TYPE.collarBeam).height;
  const z0 = e0 + t.braceHeight;
  if (z0 >= zr - 100) return [];
  // Bod osy šikmého sloupku ve výšce z0 (lineárně mezi patou a hlavou), pásek míří dovnitř k hřebeni.
  const k = (z0 - post.start.z) / (post.end.z - post.start.z);
  const tOut = (post.start.x - q.x) * s.out.x + (post.start.y - q.y) * s.out.y;
  const tHead = (post.end.x - q.x) * s.out.x + (post.end.y - q.y) * s.out.y;
  const t0 = tOut + (tHead - tOut) * k;
  const run = (zr - z0) / Math.tan(t.braceAngle * RAD);
  if (t0 - run < 100) return [];
  return [
    {
      key: `${post.key}pV`,
      role: 'brace',
      typeId: DEFAULT_BEAM_TYPE.brace,
      start: pt(q, s.out, t0, z0),
      end: pt(q, s.out, t0 - run, zr),
      vAlign: 'center',
      hAlign: 'center',
      startCut: { kind: 'to', key: post.key },
      endCut: { kind: 'to', key: `${key}b` },
    },
  ];
}
