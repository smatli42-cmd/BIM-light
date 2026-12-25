// Falešné odpovědi služeb ochran a omezení pro testy okna a e2e (navrh-situace S4): Vzorová zóna ano, ostatní nic.
// Skutečné služby se v testech nevolají. V programu se nepoužívá.
export const LIMIT_HOSTS = /(geoportal\.npu|ags\.vuv|gis\.nature|mapy\.geology|ags\.cuzk)\.(gov\.)?cz/;

export function limitAnswer(url: string): string {
  const zone = url.includes('CP_UAP/MapServer/19/');
  return JSON.stringify({ features: zone ? [{ attributes: { PrStavNazev: 'Vzorová zóna' } }] : [] });
}
