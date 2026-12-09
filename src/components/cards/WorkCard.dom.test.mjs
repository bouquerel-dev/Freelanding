import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { JSDOM } from "jsdom";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";

import { workItems } from "@/content/work";
import { WorkCard, WorkCardBackground } from "./WorkCard";

/*
 * LES VIDÉOS DES CARTES SUR TÉLÉPHONE (2026-12-09). Sous 810 px, la vignette
 * prend l'encodage léger (`srcMobile`) et le fond flouté garde l'affiche seule :
 * mesuré en production, les mp4 faisaient 80 % du poids de `/realisations`.
 * Un `JSDOM` local, comme `AnalyticsRuntime.test.mjs` : le fichier tourne sous
 * `bun test` comme sous `bunx vitest` (rejoué par le gate pre-pr-gate).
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

function installerDom({ petitEcran, sansMatchMedia = false }) {
  const dom = new JSDOM("<!doctype html><html><body></body></html>", {
    url: "http://localhost/",
    pretendToBeVisual: true,
  });
  const precedent = {
    window: globalThis.window,
    document: globalThis.document,
    navigator: globalThis.navigator,
    IntersectionObserver: globalThis.IntersectionObserver,
    ResizeObserver: globalThis.ResizeObserver,
    globaux: Object.fromEntries(GLOBAUX_DOM.map((nom) => [nom, globalThis[nom]])),
  };
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  Object.defineProperty(globalThis, "navigator", {
    value: dom.window.navigator,
    configurable: true,
    writable: true,
  });
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  dom.window.matchMedia = sansMatchMedia
    ? undefined
    : (query) => ({
        matches: query === "(max-width: 809px)" ? petitEcran : false,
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
  /* La carte arrive à l'écran dès qu'on l'observe. */
  dom.window.IntersectionObserver = class {
    constructor(rappel) {
      this.rappel = rappel;
    }
    observe(cible) {
      this.rappel([{ isIntersecting: true, target: cible }]);
    }
    unobserve() {}
    disconnect() {}
  };
  globalThis.IntersectionObserver = dom.window.IntersectionObserver;
  /* Le titre de la carte se mesure à sa largeur. */
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  /* Le grain de la carte met ses animations en pause hors de l'écran. */
  dom.window.Element.prototype.getAnimations = () => [];
  dom.window.HTMLMediaElement.prototype.play = () => Promise.resolve();
  dom.window.HTMLMediaElement.prototype.pause = () => {};
  for (const nom of GLOBAUX_DOM) globalThis[nom] = dom.window[nom];
  return {
    restaurer() {
      globalThis.window = precedent.window;
      globalThis.document = precedent.document;
      globalThis.IntersectionObserver = precedent.IntersectionObserver;
      globalThis.ResizeObserver = precedent.ResizeObserver;
      for (const nom of GLOBAUX_DOM) {
        if (precedent.globaux[nom] === undefined) delete globalThis[nom];
        else globalThis[nom] = precedent.globaux[nom];
      }
      Object.defineProperty(globalThis, "navigator", {
        value: precedent.navigator,
        configurable: true,
        writable: true,
      });
    },
  };
}

const kpsull = workItems.find((w) => w.slug === "kpsull");
if (!kpsull) throw new Error("kpsull absent de work.ts");

/** Le fichier posé sur la vidéo, chemin seul ; `null` quand rien n'est demandé. */
function fichiers(racine) {
  return [...racine.querySelectorAll("video")].map((video) =>
    video.getAttribute("src") === null ? null : new URL(video.src).pathname,
  );
}

async function monter(element) {
  const hote = document.createElement("div");
  document.body.append(hote);
  const racine = createRoot(hote);
  await act(async () => {
    racine.render(element);
  });
  return { hote, racine };
}

describe("vidéos des cartes projet selon la largeur", () => {
  let contexte;
  let monte;

  afterEach(async () => {
    if (monte) await act(async () => monte.racine.unmount());
    monte = undefined;
    contexte?.restaurer();
  });

  describe("sur téléphone", () => {
    beforeEach(() => {
      contexte = installerDom({ petitEcran: true });
    });

    it("la vignette prend l'encodage léger", async () => {
      monte = await monter(createElement(WorkCard, { work: kpsull, index: 0 }));
      expect(fichiers(monte.hote)).toEqual(["/work/kpsull/mockup-mobile.mp4"]);
    });

    it("le fond flouté garde l'affiche seule, aucun fichier vidéo demandé", async () => {
      monte = await monter(createElement(WorkCardBackground, { work: kpsull }));
      expect(fichiers(monte.hote)).toEqual([null]);
    });

    it("sans encodage léger, la vignette garde le fichier complet", async () => {
      const sansMobile = {
        ...kpsull,
        cardMockup: undefined,
        cardMedia: { kind: "video", src: "/work/kpsull/demo.mp4" },
      };
      monte = await monter(createElement(WorkCard, { work: sansMobile, index: 0 }));
      expect(fichiers(monte.hote)).toEqual(["/work/kpsull/demo.mp4"]);
    });
  });

  describe("sur ordinateur", () => {
    beforeEach(() => {
      contexte = installerDom({ petitEcran: false });
    });

    it("la vignette et le fond prennent le fichier complet", async () => {
      monte = await monter(
        createElement("div", null, [
          createElement(WorkCard, { key: "carte", work: kpsull, index: 0 }),
          createElement(WorkCardBackground, { key: "fond", work: kpsull }),
        ]),
      );
      expect(fichiers(monte.hote)).toEqual([
        "/work/kpsull/mockup.mp4",
        "/work/kpsull/demo.mp4",
      ]);
    });
  });

  it("sans matchMedia, le navigateur compte comme un grand écran", async () => {
    contexte = installerDom({ petitEcran: true, sansMatchMedia: true });
    monte = await monter(createElement(WorkCardBackground, { work: kpsull }));
    expect(fichiers(monte.hote)).toEqual(["/work/kpsull/demo.mp4"]);
  });
});
