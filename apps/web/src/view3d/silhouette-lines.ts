// Silueta oblých těles ve 3D (STAV-tvary-3d S): oblý povrch nemá vyznačené hrany, jeho obrys závisí na směru
// pohledu. Každá hrana sítě jde na kartu jednou i s normálami obou sousedních trojúhelníků a shader při každém
// snímku ukáže jen ty, kde se jedna plocha dívá k pozorovateli a druhá od něj. Při otáčení se tak nic
// nepočítá ani neposílá; perspektiva i axonometrie mají týž výpočet.
import { BufferAttribute, BufferGeometry, type LineBasicMaterial } from 'three';

/** Trojúhelníky v jedné rovině (kosinus) obrys netvoří. Volnější práh by v něm udělal mezery (mírně prohnuté plochy). */
const FLAT = 1 - 1e-9;
/** Trojúhelník nižší než tohle (mm) nemá vlastní normálu (body v přímce podél rovné hrany). */
const THIN = 1e-3;
/** Přesah zaoblené hrany přes začátek obrysu (podíl druhé normály). */
const OVERLAP = 0.03;

/**
 * Čísla stejných dvojic a trojic čísel (otevřená tabulka v typovaných polích – síť má desítky tisíc hran).
 * `find` vrátí index prvního záznamu se stejným klíčem, nebo -1 a záznam si zapamatuje.
 */
function table(count: number, hash: (i: number) => number, same: (i: number, j: number) => boolean) {
  const size = 1 << Math.ceil(Math.log2(2 * count + 2));
  const slots = new Int32Array(size).fill(-1);
  return (i: number): number => {
    for (let k = hash(i) & (size - 1); ; k = (k + 1) & (size - 1)) {
      const j = slots[k] as number;
      if (j < 0) {
        slots[k] = i;
        return -1;
      }
      if (same(i, j)) return j;
    }
  };
}

const mix = (h: number, v: number) => Math.imul((h ^ v) + (h << 5), 0x9e3779b1) ^ (h >>> 15);

/** Číslo vrcholu každého rohu; společné body trojúhelníků jsou v síti (i po ořezu) přesně stejné. */
function vertexIds(pos: readonly number[]): Uint32Array {
  const ids = new Uint32Array(pos.length / 3);
  const v = (i: number, k: number) => pos[3 * i + k] as number;
  const q = (i: number, k: number) => Math.round(v(i, k) * 64) | 0;
  const find = table(
    ids.length,
    (i) => mix(mix(mix(17, q(i, 0)), q(i, 1)), q(i, 2)),
    (i, j) => v(i, 0) === v(j, 0) && v(i, 1) === v(j, 1) && v(i, 2) === v(j, 2),
  );
  for (let i = 0; i < ids.length; i++) {
    const j = find(i);
    ids[i] = j < 0 ? i : j;
  }
  return ids;
}

/** Další roh téhož trojúhelníku. */
const next = (i: number) => (i % 3 === 2 ? i - 2 : i + 1);

/** Protější hrana (roh, kde začíná) v sousedním trojúhelníku, nebo -1. */
function twins(ids: Uint32Array): Int32Array {
  const out = new Int32Array(ids.length).fill(-1);
  const lo = (i: number) => Math.min(ids[i] as number, ids[next(i)] as number);
  const hi = (i: number) => Math.max(ids[i] as number, ids[next(i)] as number);
  const find = table(
    ids.length,
    (i) => mix(mix(17, lo(i)), hi(i)),
    // Spárovaná hrana už další trojúhelník nechce (dva díly se dotýkají hranou).
    (i, j) => (out[j] as number) < 0 && lo(i) === lo(j) && hi(i) === hi(j),
  );
  for (let i = 0; i < ids.length; i++) {
    if (ids[i] === ids[next(i)]) continue;
    const j = find(i);
    if (j >= 0) [out[i], out[j]] = [j, i];
  }
  return out;
}

/** Jednotkové normály trojúhelníků; tenký trojúhelník převezme normálu souseda přes nejdelší hranu. */
function normalsOf(pos: readonly number[], twin: Int32Array): Float32Array {
  const out = new Float32Array(pos.length / 3);
  const v = (i: number, k: number) => pos[3 * i + k] as number;
  const thin: { t: number; long: number }[] = [];
  for (let t = 0; 9 * t < pos.length; t++) {
    const i = 3 * t;
    const [ux, uy, uz] = [v(i + 1, 0) - v(i, 0), v(i + 1, 1) - v(i, 1), v(i + 1, 2) - v(i, 2)];
    const [wx, wy, wz] = [v(i + 2, 0) - v(i, 0), v(i + 2, 1) - v(i, 1), v(i + 2, 2) - v(i, 2)];
    const [x, y, z] = [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx];
    const area = Math.hypot(x, y, z);
    const sides = [Math.hypot(ux, uy, uz), Math.hypot(wx - ux, wy - uy, wz - uz), Math.hypot(wx, wy, wz)];
    const max = Math.max(...sides);
    if (area > THIN * max) out.set([x / area, y / area, z / area], i);
    else thin.push({ t, long: i + sides.indexOf(max) });
  }
  // Tenké vedle sebe: normála se předává od trojúhelníku k trojúhelníku.
  for (let left = thin; left.length;) {
    const wait = left.filter(({ t, long }) => {
      const from = 3 * Math.floor((twin[long] as number) / 3);
      if (from < 0 || (!out[from] && !out[from + 1] && !out[from + 2])) return true;
      out.set(out.subarray(from, from + 3), 3 * t);
      return false;
    });
    if (wait.length === left.length) break;
    left = wait;
  }
  return out;
}

/** Oblé těleso: trojúhelníky a body schované v jiném dílu (vše [x, y, z, …] v mm). */
export interface Contour {
  readonly mesh: readonly number[];
  readonly buried?: readonly number[] | undefined;
  /** Zaoblené hrany: úsečka a normály ploch po obou stranách (12 čísel). */
  readonly rounded?: readonly number[] | undefined;
}

/** Rohy sítě, které leží v seznamu bodů (přesně stejné souřadnice – i po ořezu). */
function marked(pos: readonly number[], points: readonly number[]): (i: number) => boolean {
  if (!points.length) return () => false;
  const key = (a: readonly number[], i: number) => `${a[3 * i]},${a[3 * i + 1]},${a[3 * i + 2]}`;
  const set = new Set(Array.from({ length: points.length / 3 }, (_, i) => key(points, i)));
  return (i) => set.has(key(pos, i));
}

/**
 * Hrany mezi dvěma trojúhelníky (roh, kde hrana začíná, a roh protější hrany), které můžou být obrysem. Hrana celá
 * schovaná uvnitř jiného dílu obrysem není – těsně pod povrchem by prosvítala.
 */
function contourEdges({ mesh: pos, buried = [] }: Contour) {
  const inside = marked(pos, buried);
  const twin = twins(vertexIds(pos));
  const normals = normalsOf(pos, twin);
  const edges: number[] = [];
  for (let i = 0; i < twin.length; i++) {
    const j = twin[i] as number;
    if (j < i) continue;
    const [a, b] = [3 * Math.floor(i / 3), 3 * Math.floor(j / 3)];
    let [cos, la, lb] = [0, 0, 0];
    for (let k = 0; k < 3; k++) {
      const [x, y] = [normals[a + k] as number, normals[b + k] as number];
      [cos, la, lb] = [cos + x * y, la + x * x, lb + y * y];
    }
    // Trojúhelník bez normály (samé tenké sousedy) by se ukázal z každého směru.
    if (cos < FLAT && la > 0 && lb > 0 && !(inside(i) && inside(next(i)))) edges.push(i);
  }
  return { pos, twin, normals, edges };
}

/** Geometrie hran oblých těles prvku (mm × `unit`) pro materiál se shaderem siluety. */
export function contourGeometry(meshes: readonly Contour[], unit: number): BufferGeometry {
  const data = meshes.map(contourEdges);
  const rounded = meshes.flatMap((m) => m.rounded ?? []);
  const count = data.reduce((s, d) => s + 6 * d.edges.length, 0) + rounded.length / 2;
  const [position, normal, normalB] = [0, 1, 2].map(() => new Float32Array(count)) as [
    Float32Array,
    Float32Array,
    Float32Array,
  ];
  let at = 0;
  for (const { pos, twin, normals, edges } of data)
    for (const i of edges) {
      const [a, b] = [3 * Math.floor(i / 3), 3 * Math.floor((twin[i] as number) / 3)];
      for (const end of [i, next(i)])
        for (let k = 0; k < 3; k++, at++) {
          position[at] = (pos[3 * end + k] as number) * unit;
          normal[at] = normals[a + k] as number;
          normalB[at] = normals[b + k] as number;
        }
    }
  // Zaoblená hrana se kreslí právě tam, kde silueta ne – stejný shader s obrácenou druhou normálou. Obě plochy se
  // k sobě kousek nakloní, aby mezi koncem hrany a začátkem obrysu v rohu nezbyla mezera.
  for (let i = 0; i < rounded.length; i += 12)
    for (const end of [i, i + 3])
      for (let k = 0; k < 3; k++, at++) {
        position[at] = (rounded[end + k] as number) * unit;
        const [a, b] = [rounded[i + 6 + k] as number, rounded[i + 9 + k] as number];
        normal[at] = a + OVERLAP * b;
        normalB[at] = -(b + OVERLAP * a);
      }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(position, 3));
  geo.setAttribute('normal', new BufferAttribute(normal, 3));
  geo.setAttribute('normalB', new BufferAttribute(normalB, 3));
  return geo;
}

/** Hrana mimo siluetu se odsune za konec zorného pole (z > w), takže se vůbec nerastruje. */
const SHADER = `#include <project_vertex>
	vec3 toEye = isPerspectiveMatrix( projectionMatrix ) ? - mvPosition.xyz : vec3( 0.0, 0.0, 1.0 );
	if ( dot( normalMatrix * normal, toEye ) * dot( normalMatrix * normalB, toEye ) > 0.0 )
		gl_Position.z = 2.0 * gl_Position.w;`;

/** Z obyčejné čáry udělá čáru siluety (barva, síla i ořez zůstanou). */
export function asContour(m: LineBasicMaterial): LineBasicMaterial {
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = `attribute vec3 normalB;\n${sh.vertexShader.replace('#include <project_vertex>', SHADER)}`;
  };
  m.customProgramCacheKey = () => 'contour-line';
  return m;
}
