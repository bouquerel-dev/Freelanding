import { afterEach, describe, expect, it } from "bun:test";
import { JSDOM } from "jsdom";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";

import { famillesPrix, fourchetteHT, sectionPrix } from "@/content/prix";
import { PrixSection } from "./PrixSection";

/**
 * Les prix par exemple, montés dans jsdom : une seule famille visible à la fois,
 * toutes présentes dans le HTML, et le bouton de rendez-vous suit la famille.
 */
let restaurer;
let racine;

async function monter() {
  const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/", pretendToBeVisual: true });
  const w = dom.window;
  const precedent = {
    window: globalThis.window,
    document: globalThis.document,
    self: globalThis.self,
    requestAnimationFrame: globalThis.requestAnimationFrame,
    cancelAnimationFrame: globalThis.cancelAnimationFrame,
    IntersectionObserver: globalThis.IntersectionObserver,
  };
  w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  globalThis.window = w;
  globalThis.document = w.document;
  globalThis.self = w;
  globalThis.requestAnimationFrame = (rappel) => setTimeout(() => rappel(Date.now()), 0);
  globalThis.cancelAnimationFrame = (id) => clearTimeout(id);
  globalThis.IntersectionObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  restaurer = () => Object.assign(globalThis, precedent);
  const hote = w.document.createElement("div");
  w.document.body.appendChild(hote);
  racine = createRoot(hote);
  await act(async () => {
    racine.render(createElement(PrixSection));
  });
  return hote;
}

afterEach(async () => {
  await act(async () => racine?.unmount());
  racine = undefined;
  restaurer?.();
});

describe("PrixSection", () => {
  const visibles = (hote) => [...hote.querySelectorAll("[data-famille]")].filter((p) => !p.hidden);

  it("ouvre sur la famille par défaut et rend les prix des cinq familles", async () => {
    const hote = await monter();
    expect(visibles(hote).map((p) => p.dataset.famille)).toEqual([sectionPrix.familleParDefaut]);
    const texte = hote.textContent.toLowerCase();
    for (const f of famillesPrix) {
      for (const e of f.exemples) expect(texte).toContain(fourchetteHT(e).toLowerCase());
    }
  });

  it("montre la famille choisie, ses exemples et son rendez-vous", async () => {
    const hote = await monter();
    const boutons = [...hote.querySelectorAll("button[aria-pressed]")];
    expect(boutons.map((b) => b.textContent)).toEqual(famillesPrix.map((f) => f.onglet));
    for (const [i, f] of famillesPrix.entries()) {
      await act(async () => boutons[i].click());
      expect(boutons.map((b) => b.getAttribute("aria-pressed"))).toEqual(famillesPrix.map((g) => String(g === f)));
      const [panneau, ...autres] = visibles(hote);
      expect(autres).toHaveLength(0);
      expect(panneau.dataset.famille).toBe(f.id);
      expect(panneau.querySelectorAll("li")).toHaveLength(f.exemples.length);
      expect(panneau.querySelector("[data-part=bouton-appel]").getAttribute("href")).toBe(f.rendezVous);
    }
  });
});
