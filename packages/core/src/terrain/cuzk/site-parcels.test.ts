// Parcely jako podklad situace (navrh-situace 3.3 a 6.5): místo čísla z definičního bodu katastru, druh pozemku a
// snímek na šířku. Odpovědi služeb jsou uložené.
import { describe, expect, it } from 'vitest';
import type { DownloadRequest } from '../../persistence/platform.ts';
import { fetchPhoto, fetchSiteParcels } from './client.ts';
import { REPLIES } from './fixtures/replies.ts';

const BOX = { x0: -487375, y0: -1123150, x1: -487335, y1: -1123110 };

function net(points: () => Promise<Uint8Array>) {
  const asked: string[] = [];
  const download = ({ url }: DownloadRequest) => {
    asked.push(url);
    return url.includes('/0/query') ? points() : Promise.resolve(REPLIES.buildingParcels);
  };
  return { asked, download };
}

describe('navrh-situace S1 2: čísla parcel z katastru', () => {
  it('stavební parcela v Libhošti má „st.“, místo čísla, druh pozemku', async () => {
    const { parcels, labels } = await fetchSiteParcels(
      net(() => Promise.resolve(REPLIES.buildingPoints)),
      BOX,
    );
    expect(labels).toBe(true);
    const st = parcels.find((p) => p.number === 'st. 882');
    expect(st).toMatchObject({ landKind: 13, labelAt: [-487362.47, -1123131.42], areaM2: 25 });
    expect(parcels.find((p) => p.number === '179/4')).toMatchObject({ landKind: 5 });
  });

  it('navrh-teren 3.1: oříznutá nebo prázdná odpověď je chyba, jinak by se chybějící parcely smazaly', async () => {
    const reply = (over: object) => {
      const text = JSON.stringify({ type: 'FeatureCollection', features: [], ...over });
      return { download: () => Promise.resolve(Uint8Array.from(text, (c) => c.charCodeAt(0))) };
    };
    await expect(fetchSiteParcels(reply({}), BOX)).rejects.toThrow(/mapa tu není/);
    for (const cut of [{ exceededTransferLimit: true }, { properties: { exceededTransferLimit: true } }])
      await expect(fetchSiteParcels(reply(cut), BOX)).rejects.toThrow(/Zmenši/);
  });

  it('místa čísel nepřijdou: parcely zůstanou, jen bez nich', async () => {
    const { parcels, labels } = await fetchSiteParcels(
      net(() => Promise.reject(new Error('x'))),
      BOX,
    );
    expect(labels).toBe(false);
    expect(parcels.length).toBeGreaterThan(5);
    expect(parcels.every((p) => !p.labelAt)).toBe(true);
  });

  it('odejde jen výřez, nic o projektu ani uživateli', async () => {
    const n = net(() => Promise.resolve(REPLIES.buildingPoints));
    await fetchSiteParcels(n, BOX);
    for (const url of n.asked) {
      const keys = [...url.matchAll(/[?&](\w+)=/g)].map((m) => m[1]).sort();
      expect(keys).toEqual(['f', 'geometry', 'geometryType', 'inSR', 'outFields', 'outSR', 'returnGeometry', 'spatialRel']); // prettier-ignore
    }
  });

  it('snímek v jiném rozměru, než o jaký si program řekl, se odmítne', async () => {
    const photo = { download: () => Promise.resolve(REPLIES.photo) };
    await expect(fetchPhoto(photo, BOX, { w: 1560, h: 1104 })).rejects.toThrow(/nečekaném tvaru/);
  });
});
