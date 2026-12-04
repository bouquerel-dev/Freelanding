import { afterEach, describe, expect, it } from "bun:test";
import { JSDOM } from "jsdom";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { frameData, frameSteps } from "motion/react";

import { siteConfig } from "@/content/site";
import { FloatingNav } from "./FloatingNav";

/**
 * Le menu flottant monté dans jsdom (2026-12-04). Ce que ces tests gardent :
 *   - dès 1200 px, la pastille attend en haut, hors champ, jusqu'à 140 px de
 *     défilement, ou jusqu'à ce qu'elle ait le focus, et le panneau s'ouvre
 *     vers le bas depuis elle ;
 *   - sous 1200 px, rien ne change : pastille en bas, panneau qui monte ;
 *   - avant la première image, la pastille reste transparente sur ordinateur,
 *     puis elle s'affiche ;
 *   - côté serveur, le menu se rend en version téléphone.
 */
let etat;

function installer({ ordinateur }) {
  const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/", pretendToBeVisual: true });
  const w = dom.window;
  const precedent = {
    window: globalThis.window,
    document: globalThis.document,
    self: globalThis.self,
    requestAnimationFrame: globalThis.requestAnimationFrame,
    cancelAnimationFrame: globalThis.cancelAnimationFrame,
    HTMLElement: globalThis.HTMLElement,
    SVGElement: globalThis.SVGElement,
    Element: globalThis.Element,
  };
  etat = { ecouteurs: 0 };
  w.matchMedia = (q) => ({
    matches: q === "(min-width: 1200px)" ? ordinateur : false,
    addEventListener() {
      etat.ecouteurs++;
    },
    removeEventListener() {
      etat.ecouteurs--;
    },
  });
  globalThis.window = w;
  globalThis.document = w.document;
  globalThis.self = w;
  // motion teste la nature de l'élément animé avant de choisir son moteur.
  globalThis.HTMLElement = w.HTMLElement;
  globalThis.SVGElement = w.SVGElement;
  globalThis.Element = w.Element;
  globalThis.requestAnimationFrame = (rappel) => setTimeout(() => rappel(Date.now()), 0);
  globalThis.cancelAnimationFrame = (id) => clearTimeout(id);
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  etat.restaurer = () => Object.assign(globalThis, precedent);
  return w;
}

async function monter(options) {
  const w = installer(options);
  const hote = w.document.createElement("div");
  w.document.body.appendChild(hote);
  etat.racine = createRoot(hote);
  await act(async () => etat.racine.render(createElement(FloatingNav, { site: siteConfig })));
  return { w, hote };
}

/**
 * motion retient `requestAnimationFrame` au premier import, pour tout le
 * process : sous `bun test`, un fichier précédent a pu le charger sans horloge,
 * et ses ressorts ne passeraient plus une image. Le test fait donc tourner
 * lui-même les étapes de son moteur, une image toutes les 16 ms.
 */
const ETAPES = ["setup", "read", "resolveKeyframes", "preUpdate", "update", "preRender", "render", "postRender"];
function image() {
  if (frameData.isProcessing) return;
  const maintenant = performance.now();
  frameData.delta = Math.min(Math.max(maintenant - frameData.timestamp, 1), 40);
  frameData.timestamp = maintenant;
  frameData.isProcessing = true;
  for (const etape of ETAPES) frameSteps[etape].process(frameData);
  frameData.isProcessing = false;
}

const attendre = (ms) =>
  act(async () => {
    const fin = performance.now() + ms;
    while (performance.now() < fin) {
      await new Promise((suite) => setTimeout(suite, 16));
      image();
    }
  });

function parties(hote) {
  const burger = hote.querySelector("button[aria-controls]");
  const panneau = hote.querySelector(`#${burger.getAttribute("aria-controls")}`);
  return { burger, panneau, dock: panneau.parentElement };
}

async function defiler(w, y) {
  w.scrollY = y;
  await act(async () => w.dispatchEvent(new w.Event("scroll")));
}

afterEach(async () => {
  await act(async () => etat.racine?.unmount());
  etat.racine = undefined;
  etat.restaurer();
});

describe("FloatingNav, ordinateur (dès 1200 px)", () => {
  it("reste transparente avant la première image, puis attend en haut hors champ", async () => {
    const { hote } = await monter({ ordinateur: true });
    const { dock, panneau } = parties(hote);
    expect(dock.className).toContain("desktop:opacity-0");
    expect(dock.style.transform).toContain("translateY(-100px)");
    expect(panneau.style.transform).toBe("scale(0.94) translateY(-12px)");
    await attendre(20);
    expect(dock.className).not.toContain("desktop:opacity-0");
    expect(etat.ecouteurs).toBe(1);
  });

  it("paraît passé 140 px de défilement, repart en haut de page", async () => {
    const { w, hote } = await monter({ ordinateur: true });
    await attendre(20);
    const { dock } = parties(hote);
    await defiler(w, 141);
    await attendre(800);
    expect(dock.style.transform).not.toContain("translateY(-100px)");
    await defiler(w, 140);
    await attendre(800);
    expect(dock.style.transform).toContain("translateY(-100px)");
  });

  it("paraît au focus du clavier, repart au départ du focus, et s'ouvre vers le bas", async () => {
    const { hote } = await monter({ ordinateur: true });
    await attendre(20);
    const { burger, panneau, dock } = parties(hote);
    await act(async () => burger.focus());
    await attendre(800);
    expect(dock.style.transform).not.toContain("translateY(-100px)");
    await act(async () => burger.blur());
    await attendre(800);
    expect(dock.style.transform).toContain("translateY(-100px)");
    await act(async () => burger.click());
    expect(panneau.style.transform).toBe("scale(1) translateY(0)");
    await attendre(800);
    expect(dock.style.transform).not.toContain("translateY(-100px)");
  });

  it("au démontage, cesse d'écouter la largeur d'écran", async () => {
    await monter({ ordinateur: true });
    await act(async () => etat.racine.unmount());
    etat.racine = undefined;
    expect(etat.ecouteurs).toBe(0);
  });
});

describe("FloatingNav, sous 1200 px", () => {
  it("pastille en bas hors champ, révélée au focus, panneau qui monte", async () => {
    const { hote } = await monter({ ordinateur: false });
    const { burger, panneau, dock } = parties(hote);
    expect(dock.style.transform).toContain("translateY(70px)");
    expect(panneau.style.transform).toBe("translateX(-50%) scale(0.9) translateY(20px)");
    await act(async () => burger.focus());
    await attendre(800);
    expect(dock.style.transform).not.toContain("translateY(70px)");
    await act(async () => burger.click());
    expect(panneau.style.transform).toBe("translateX(-50%) scale(1) translateY(0)");
  });
});

describe("FloatingNav, côté serveur", () => {
  it("se rend en version téléphone, transparente sur ordinateur jusqu'à l'hydratation", () => {
    const html = renderToStaticMarkup(createElement(FloatingNav, { site: siteConfig }));
    expect(html).toContain("translateX(-50%) scale(0.9) translateY(20px)");
    expect(html).toContain("desktop:opacity-0");
  });
});
