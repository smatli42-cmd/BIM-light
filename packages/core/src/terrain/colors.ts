/** Výchozí barvy terénu (navrh-teren kap. 8, maketa D1); povrch přepíše styl nebo pravidlo (surfaceColor). */
export const TERRAIN_COLORS = {
  surface: '#c4ceac',
  soil: '#baa484',
  contour: '#8a5a2b',
  /** Vrstevnice na leteckém snímku. */
  contourOnPhoto: '#ffe28c',
  parcel: '#d6423a',
  /** Čáry šrafy zeminy v řezu (materiál Zemina). */
  soilHatch: '#7a6045',
} as const;
