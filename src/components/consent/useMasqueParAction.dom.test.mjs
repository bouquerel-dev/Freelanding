import "@/components/analytics/cle-posthog-de-test.mjs";

import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { JSDOM } from "jsdom";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";

import { ConsentBanner } from "./ConsentBanner";
import { ConsentProvider } from "./ConsentProvider";
import { useMasqueParAction } from "./useMasqueParAction";

/*
 * LE BANDEAU S'EFFACE DEVANT L'ACTION DU HAUT (2026-12-09, 27 visiteurs simulés
 * sur 100 ne voyaient pas « Réserver »). JSDOM ne calcule aucune mise en page :
 * chaque test pose lui-même les rectangles, lus par `getBoundingClientRect`.
 * Fenêtre JSDOM : 1024 × 768.
 */
const GLOBAUX_DOM = [
  "self",
  "Node",
  "Element",
  "HTMLElement",
  "SVGElement",
  "getComputedStyle",
  "requestAnimationFrame",
  "cancelAnimationFrame",
];

/** Ce que mesure tout élément sans rectangle propre : la carte et son enveloppe. */
const RECT_CARTE = { top: 500, bottom: 700, left: 0, right: 390, width: 390, height: 200 };
const ACTION_COUVERTE = { top: 520, bottom: 568, left: 20, right: 200, width: 180, height: 48 };
const ACTION_DEGAGEE = { top: 100, bottom: 148, left: 20, right: 200, width: 180, height: 48 };

function installerDom() {
  const dom = new JSDOM("<!doctype html><html><body></body></html>", {
    url: "http://localhost/",
    pretendToBeVisual: true,
  });
  const precedent = {
    window: globalThis.window,
    document: globalThis.document,
    navigator: globalThis.navigator,
    localStorage: globalThis.localStorage,
    globaux: Object.fromEntries(GLOBAUX_DOM.map((nom) => [nom, globalThis[nom]])),
  };
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  for (const nom of ["navigator", "localStorage"]) {
    Object.defineProperty(globalThis, nom, {
      value: dom.window[nom],
      configurable: true,
      writable: true,
    });
  }
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  dom.window.matchMedia = (query) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener() {},
    removeListener() {},
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() {
      return true;
    },
  });
  /* Les rectangles : un élément marqué `data-rect` lit le sien dans `rects`. */
  const rects = new Map();
  dom.window.Element.prototype.getBoundingClientRect = function () {
    return rects.get(this.dataset?.rect) ?? RECT_CARTE;
  };
  Object.defineProperty(dom.window.HTMLElement.prototype, "offsetHeight", {
    configurable: true,
    get: () => RECT_CARTE.height,
  });
  for (const nom of GLOBAUX_DOM) globalThis[nom] = dom.window[nom];
  return {
    rects,
    restaurer() {
      globalThis.window = precedent.window;
      globalThis.document = precedent.document;
      for (const nom of GLOBAUX_DOM) {
        if (precedent.globaux[nom] === undefined) delete globalThis[nom];
        else globalThis[nom] = precedent.globaux[nom];
      }
      for (const nom of ["navigator", "localStorage"]) {
        Object.defineProperty(globalThis, nom, {
          value: precedent[nom],
          configurable: true,
          writable: true,
        });
      }
    },
  };
}

/** Le contenu de la page : l'action du héros et des leurres qui ne comptent pas. */
function poserPage() {
  document.body.insertAdjacentHTML(
    "afterbegin",
    `<main>
      <a href="/rdv" data-rect="action">Réserver un créneau</a>
      <a href="tel:+33600000000" data-rect="vide">Appeler</a>
      <span data-cta-haut data-rect="plat"></span>
      <a href="/rdv/demonstration" data-rect="bas">Démonstration</a>
    </main>`,
  );
}

/** Laisse passer une image d'animation (JSDOM : 60 i/s). */
async function image() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 40));
  });
}

async function monter(element) {
  const hote = document.createElement("div");
  document.body.append(hote);
  const racine = createRoot(hote);
  await act(async () => {
    racine.render(element);
  });
  return racine;
}

/** Écrit la valeur du hook dans le document : `masque` ou `visible`. */
function Sonde({ carte, actif }) {
  const masque = useMasqueParAction(carte, actif);
  return createElement("output", null, masque ? "masque" : "visible");
}

function valeur() {
  return document.querySelector("output")?.textContent;
}

describe("useMasqueParAction", () => {
  let contexte;
  let racine;

  beforeEach(() => {
    contexte = installerDom();
    contexte.rects.set("action", ACTION_COUVERTE);
    contexte.rects.set("vide", { ...ACTION_COUVERTE, width: 0 });
    contexte.rects.set("plat", { ...ACTION_COUVERTE, height: 0 });
    contexte.rects.set("bas", { ...ACTION_COUVERTE, top: 900, bottom: 948 });
  });

  afterEach(async () => {
    if (racine) await act(async () => racine.unmount());
    racine = undefined;
    contexte.restaurer();
  });

  it("la carte glisse hors de l'écran quand elle couvrirait « Réserver », puis revient", async () => {
    poserPage();
    racine = await monter(createElement(ConsentProvider, null, createElement(ConsentBanner)));
    await image();
    const carte = document.querySelector('[role="region"]');
    expect(carte?.hasAttribute("data-masque")).toBe(true);
    expect(carte?.hasAttribute("inert")).toBe(true);
    expect(carte?.className).toContain("translate-y-[calc(100%+24px)]");

    // Le visiteur fait défiler : l'action passe au-dessus de la carte.
    contexte.rects.set("action", ACTION_DEGAGEE);
    window.dispatchEvent(new window.Event("scroll"));
    window.dispatchEvent(new window.Event("scroll"));
    await image();
    expect(carte?.hasAttribute("data-masque")).toBe(false);
    expect(carte?.className).toContain("pointer-events-auto");
  });

  it("sans action au premier écran, la carte reste affichée", async () => {
    document.body.innerHTML = "<main><p>Texte</p></main>";
    racine = await monter(createElement(ConsentProvider, null, createElement(ConsentBanner)));
    await image();
    expect(document.querySelector('[role="region"]')?.hasAttribute("data-masque")).toBe(false);
  });

  it("recompte les actions au redimensionnement", async () => {
    document.body.innerHTML = "<main></main>";
    const carte = { current: document.createElement("div") };
    document.body.append(carte.current);
    racine = await monter(createElement(Sonde, { carte, actif: true }));
    await image();
    expect(valeur()).toBe("visible");

    poserPage();
    window.dispatchEvent(new window.Event("resize"));
    await image();
    expect(valeur()).toBe("masque");
  });

  it("une carte hors du document se mesure elle-même", async () => {
    poserPage();
    racine = await monter(
      createElement(Sonde, { carte: { current: document.createElement("div") }, actif: true }),
    );
    await image();
    expect(valeur()).toBe("masque");
  });

  it("sans carte montée, rien n'est masqué", async () => {
    poserPage();
    racine = await monter(createElement(Sonde, { carte: { current: null }, actif: true }));
    await image();
    expect(valeur()).toBe("visible");
  });

  it("inactive (panneau ouvert), la carte n'est jamais masquée", async () => {
    poserPage();
    const carte = { current: document.createElement("div") };
    racine = await monter(createElement(Sonde, { carte, actif: true }));
    await image();
    expect(valeur()).toBe("masque");
    await act(async () => racine.render(createElement(Sonde, { carte, actif: false })));
    expect(valeur()).toBe("visible");
  });

  it("démontée avant la première mesure, elle annule l'image prévue", async () => {
    poserPage();
    const annulees = [];
    const annuler = window.cancelAnimationFrame.bind(window);
    window.cancelAnimationFrame = (id) => {
      annulees.push(id);
      annuler(id);
    };
    const local = await monter(
      createElement(Sonde, { carte: { current: document.createElement("div") }, actif: true }),
    );
    await act(async () => local.unmount());
    expect(annulees).toHaveLength(1);
    await image();
    expect(valeur()).toBeUndefined();
  });
});
