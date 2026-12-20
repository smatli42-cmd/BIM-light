// Knihovna materiálů – kovy a sklo (μ neurčeno: parotěsné).
import { lib, type LibraryMaterial } from './make.ts';

export const KOVY_SKLO: readonly LibraryMaterial[] = [
  lib('steel', 'Ocel', 'Kov', 'hatch.kovy', '#6f7c87', [50, 7850, 440, null], {
    appearanceId: 'povrch.ocel',
  }),
  // Plechové díly nábytku (fronta-nalezu-2 PK2-6): ocel s práškovou barvou a nerez (orientační hodnoty).
  lib('steel-painted', 'Ocel lakovaná černá', 'Kov', 'hatch.kovy', '#2b2d30', [50, 7850, 440, null], {
    appearanceId: 'povrch.ocel-lakovana',
  }),
  lib('stainless', 'Nerez', 'Kov', 'hatch.kovy', '#b9bec2', [15, 7900, 500, null], {
    appearanceId: 'povrch.nerez',
  }),
  lib('aluminium', 'Hliník', 'Kov', 'hatch.kovy', '#a7adb3', [160, 2700, 880, null], {
    appearanceId: 'povrch.hlinik',
  }),
  lib('glass', 'Sklo', 'Sklo', 'hatch.sklo', '#9cc7d6', [1, 2500, 750, null], {
    appearanceId: 'povrch.sklo',
    transparent3D: true,
  }),
  // Sklo nábytku (E4c prosklená dvířka, E4b zrcadlo): druhy skla do výplně rámových dvířek.
  lib('glass-satin', 'Sklo satinato', 'Sklo', 'hatch.sklo', '#dfe9ec', [1, 2500, 750, null], {
    appearanceId: 'povrch.sklo-satinato',
    transparent3D: true,
  }),
  lib('glass-smoked', 'Sklo kouřové', 'Sklo', 'hatch.sklo', '#5d6266', [1, 2500, 750, null], {
    appearanceId: 'povrch.sklo-kourove',
    transparent3D: true,
  }),
  lib('glass-reflective', 'Sklo reflexní', 'Sklo', 'hatch.sklo', '#7f97a3', [1, 2500, 750, null], {
    appearanceId: 'povrch.sklo-reflexni',
    transparent3D: true,
  }),
  lib('mirror', 'Zrcadlo', 'Sklo', 'hatch.sklo', '#c9d3d8', [1, 2500, 750, null], {
    appearanceId: 'povrch.zrcadlo',
  }),
];
