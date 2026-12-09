import { describe, expect, it } from "bun:test";

import { seChevauchent } from "./useMasqueParAction";

/*
 * Le bandeau s'efface quand le bouton d'action du haut passerait dessous
 * (2026-12-09 : 27 visiteurs simulés sur 100 ne voyaient pas « Réserver »).
 */
describe("seChevauchent", () => {
  const carte = { top: 560, left: 12, right: 363 };

  it("vrai quand le bouton descend sous le haut de la carte", () => {
    expect(seChevauchent({ top: 520, bottom: 568, left: 20, right: 355 }, carte, 667)).toBe(true);
  });

  it("vrai dans la marge de 8 px au-dessus de la carte", () => {
    expect(seChevauchent({ top: 505, bottom: 555, left: 20, right: 355 }, carte, 667)).toBe(true);
  });

  it("faux quand le bouton est assez haut", () => {
    expect(seChevauchent({ top: 480, bottom: 540, left: 20, right: 355 }, carte, 667)).toBe(false);
  });

  it("faux quand le bouton est sorti de l'écran, en haut ou en bas", () => {
    expect(seChevauchent({ top: -80, bottom: -20, left: 20, right: 355 }, carte, 667)).toBe(false);
    expect(seChevauchent({ top: 700, bottom: 750, left: 20, right: 355 }, carte, 667)).toBe(false);
  });

  it("faux quand ils ne se croisent pas en largeur (carte dans le coin, bureau)", () => {
    const coin = { top: 820, left: 820, right: 1424 };
    expect(seChevauchent({ top: 800, bottom: 850, left: 30, right: 250 }, coin, 900)).toBe(false);
  });
});
