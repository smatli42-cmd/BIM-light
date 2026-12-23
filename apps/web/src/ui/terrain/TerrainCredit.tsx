// Uvedení zdroje leteckého snímku ve 3D (navrh-teren kap. 7: licence CC BY 4.0).
import type { SiteImage } from '@bim-light/core';
import '../../styles/terrain.css';

export function TerrainCredit({ photo }: { photo: Pick<SiteImage, 'origin' | 'fetched'> }) {
  if (photo.origin !== 'cuzk') return null;
  return (
    <div class="terrain-credit" data-testid="terrain-credit">
      Ortofoto © ČÚZK, {photo.fetched.slice(0, 4)}, CC BY 4.0
    </div>
  );
}
