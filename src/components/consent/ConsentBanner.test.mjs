import "@/components/analytics/cle-posthog-de-test.mjs";
import { describe, expect, it } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { ConsentBanner } from "./ConsentBanner";
import { ConsentProvider } from "./ConsentProvider";

/*
 * Rendu serveur de la bannière (2026-11-24, « fixe en bas de l'écran
 * sur mobile et en bas à droite sur desktop ») : elle est dans le HTML, entre
 * par l'animation CSS, colle au bas sur téléphone et se cale dans le coin bas
 * droit au-delà.
 */
const html = renderToStaticMarkup(createElement(ConsentProvider, null, createElement(ConsentBanner)));

describe("ConsentBanner, rendu serveur", () => {
  it("est rendue en attente, avec son entrée CSS", () => {
    // L'animation d'entrée se lit sur cet attribut (globals.css).
    expect(html).toMatch(/data-consent-ui="" data-consent-attente=""/u);
  });

  it("colle au bas sur téléphone, coin bas droit au-delà, sur une ligne", () => {
    expect(html).toContain("bottom-[max(12px,env(safe-area-inset-bottom))]");
    expect(html).toContain("justify-end");
    expect(html).toContain("desktop:inset-x-[16px] desktop:bottom-[16px]");
    // Une ligne dès la tablette : la carte prend la largeur de son contenu.
    expect(html).toContain("tablet:w-auto tablet:max-w-[680px]");
    expect(html).toContain("tablet:flex-row");
    expect(html).toContain("tablet:whitespace-nowrap");
  });

  it("refuse en un clic, par un lien visible, avant « Accepter »", () => {
    const refus = html.indexOf(">Continuer sans accepter<");
    const accord = html.indexOf(">Accepter<");
    expect(refus).toBeGreaterThan(0);
    expect(accord).toBeGreaterThan(refus);
    // Blanc plein et souligné, jamais grisé.
    const bouton = html.slice(html.lastIndexOf("<button", refus), refus);
    expect(bouton).toContain("text-foreground underline");
    expect(bouton).not.toMatch(/text-white\/[0-6]0/u);
  });
});
