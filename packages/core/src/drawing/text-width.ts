// Odhad šířky textu na papíře (mm) pro rozvržení v jádře (kóty terénu, popisky skladeb, rozpiska výkresu
// obkladu): písmo zná jen vykreslení, jádro počítá s průměrnou šířkou znaku 0,62 × výška (bezpatkové písmo).
export const textWidth = (text: string, h: number) => text.length * h * 0.62;
