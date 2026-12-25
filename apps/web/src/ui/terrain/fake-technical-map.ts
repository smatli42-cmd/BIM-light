// Digitální technická mapa pro testy (navrh-situace S3): vymyšlené sítě v přesném tvaru skutečných odpovědí. V programu
// se nepoužívá.
import { onePng } from '../../../../../packages/core/src/terrain/testing-png.ts';

export const NETWORK_REPLY = {
  objektovytypnazev: 'Trasa stokové sítě',
  nazevspravce: 'Vymyšlená vodohospodářská společnost a.s.',
  zpusobporizeniti: 'přibližným zákresem',
  neuplnadata: true,
  material: 'zděná stoka',
  datumvkladu: '2026-01-19T00:00:00',
};

/** Odpověď na dotaz technické mapě; jiná adresa null. Teplo je prázdné, ostatní druhy mají čáru přes střed. */
export function technicalAnswer(url: string): Uint8Array | null {
  if (!url.includes('dmvs.cuzk')) return null;
  const q = new URL(url).searchParams;
  if (q.get('REQUEST') === 'GetFeatureInfo')
    return new TextEncoder().encode(JSON.stringify({ features: [{ properties: NETWORK_REPLY }] }));
  const [w, h] = [Number(q.get('WIDTH')), Number(q.get('HEIGHT'))];
  const row = Math.floor(h / 2);
  return onePng(w, h, (_x, y) => q.get('LAYERS') !== 'teplo' && Math.abs(y - row) < 2);
}
