// Služby ČÚZK pro testy situace S2: vymyšlené katastrální území, budova, ulice, adresa a soubor katastrální mapy v přesném
// tvaru skutečných odpovědí. V programu se nepoužívá.
const text = (s: string) => new TextEncoder().encode(s);
const json = (features: readonly unknown[]) => text(JSON.stringify({ type: 'FeatureCollection', features }));
const feature = (type: string, coordinates: unknown, properties: unknown = {}) => ({
  type: 'Feature',
  properties,
  geometry: { type, coordinates },
});

/** Katastrální území výřezu; `digital` false = mapa je jen obrázek. */
export const areasAnswer = (digital: boolean) =>
  json([
    {
      type: 'Feature',
      geometry: null,
      properties: { kod: 727164, nazev: 'Vinohrady', existujedigitalnimapa: digital ? '1' : '0' },
    },
  ]);

/** Čára a značka katastrální mapy uvnitř vymyšlené parcely. */
const DXF = [
  '0|SECTION|2|BLOCKS|0|BLOCK|2|3_05$VZOR|0|LINE|8|0|10|-0.5|20|0.5|11|0|21|-0.5|0|ENDBLK|0|ENDSEC',
  '0|SECTION|2|ENTITIES|0|POLYLINE|8|21800|66|1|70|0',
  '0|VERTEX|10|-741510.00|20|-1044050.00|0|VERTEX|10|-741500.00|20|-1044050.00|0|SEQEND',
  '0|INSERT|8|21900|2|3_05$VZOR|10|-741470.00|20|-1044010.00|41|1|42|1|0|ENDSEC|0|EOF',
]
  .join('|')
  .replaceAll('|', '\n');

/** Archiv ZIP s jedním nekomprimovaným souborem ze dne 18. 12. 2026. */
function zip(name: string, data: Uint8Array): Uint8Array {
  const n = text(name);
  const [head, dir] = [30 + n.length, 46 + n.length];
  const v = new DataView(new ArrayBuffer(head + data.length + dir + 22));
  const out = new Uint8Array(v.buffer);
  const day = ((2026 - 1980) << 9) | (12 << 5) | 18;
  v.setUint32(0, 0x04034b50, true);
  v.setUint16(26, n.length, true);
  out.set(n, 30);
  out.set(data, head);
  const at = head + data.length;
  v.setUint32(at, 0x02014b50, true);
  v.setUint16(at + 14, day, true);
  v.setUint32(at + 20, data.length, true);
  v.setUint32(at + 24, data.length, true);
  v.setUint16(at + 28, n.length, true);
  out.set(n, at + 46);
  v.setUint32(at + dir, 0x06054b50, true);
  v.setUint32(at + dir + 16, at, true);
  return out;
}

const BUILDING = [[-741500, -1044040], [-741490, -1044040], [-741490, -1044030], [-741500, -1044030]]; // prettier-ignore
const STREET = [[-741600, -1044070], [-741400, -1044070]]; // prettier-ignore

/** Odpověď služeb katastrální mapy, ulic a adres; jiná adresa null. */
export function mapAnswer(url: string): Uint8Array | null {
  if (url.includes('MapServer/7/query')) return areasAnswer(true);
  if (url.includes('MapServer/3/query')) return json([feature('Polygon', [BUILDING])]);
  if (url.includes('MapServer/4/query'))
    return json([feature('MultiLineString', [STREET], { nazev: 'Vzorová' })]);
  if (url.includes('MapServer/1/query'))
    return json([feature('Point', [-741495, -1044035], { cislodomovni: 12, cisloorientacni: 3 })]);
  return url.includes('/dxf/ku/') ? zip('727164.dxf', text(DXF)) : null;
}
