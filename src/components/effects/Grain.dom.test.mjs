import { afterEach, describe, expect, it } from "bun:test";
import { JSDOM } from "jsdom";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { Grain } from "./Grain";

/*
 * Le grain partage un seul IntersectionObserver entre tous ses calques. Ce
 * test garde qu'il appartient à la fenêtre où le calque se monte : `bun test`
 * charge les modules une fois pour tous les fichiers, et l'observateur créé
 * sous la fenêtre d'un fichier précédent (WorkCard, avec son faux observateur
 * qui répond tout de suite) était repris par le suivant (SchemaSection), dont
 * les nœuds n'ont pas `getAnimations` : six échecs en CI le 2026-12-17.
 */
const CLES = ["window", "document", "IntersectionObserver", "matchMedia"];
const precedent = Object.fromEntries(CLES.map((cle) => [cle, globalThis[cle]]));
let racine;

/** Une fenêtre chargée et son observateur, qui note les nœuds observés. */
async function fenetre() {
  const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/", pretendToBeVisual: true });
  if (dom.window.document.readyState !== "complete") {
    await new Promise((fin) => dom.window.addEventListener("load", fin, { once: true }));
  }
  const observes = [];
  const crees = [];
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.matchMedia = () => ({ matches: false });
  globalThis.IntersectionObserver = class {
    constructor() {
      crees.push(this);
    }
    observe(cible) {
      observes.push(cible);
    }
    unobserve() {}
    disconnect() {}
  };
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  return { dom, observes, crees };
}

async function monterGrain(dom, nombre = 1) {
  const hote = dom.window.document.createElement("div");
  dom.window.document.body.appendChild(hote);
  racine = createRoot(hote);
  const calques = Array.from({ length: nombre }, (_, i) => createElement(Grain, { key: i }));
  await act(async () => racine.render(createElement("div", null, ...calques)));
  return hote.firstElementChild;
}

afterEach(async () => {
  await act(async () => racine?.unmount());
  racine = undefined;
  Object.assign(globalThis, precedent);
});

describe("Grain, observateur partagé", () => {
  it("observe le calque avec l'observateur de sa propre fenêtre, pas celui d'une fenêtre précédente", async () => {
    const premiere = await fenetre();
    await monterGrain(premiere.dom);
    expect(premiere.observes).toHaveLength(1);
    await act(async () => racine.unmount());
    racine = undefined;

    const seconde = await fenetre();
    const hote = await monterGrain(seconde.dom);
    expect(seconde.observes).toHaveLength(1);
    expect(seconde.observes[0]).toBe(hote.firstElementChild);
    expect(premiere.observes).toHaveLength(1);
  });

  it("dans une même fenêtre, tous les calques partagent un seul observateur", async () => {
    const { dom, observes, crees } = await fenetre();
    const hote = await monterGrain(dom, 3);
    expect(observes).toHaveLength(3);
    expect(observes.every((cible, i) => cible === hote.children[i])).toBe(true);
    expect(crees).toHaveLength(1);
  });

  it("sans IntersectionObserver, le calque se rend sans rien observer", async () => {
    const { dom } = await fenetre();
    globalThis.IntersectionObserver = undefined;
    const hote = await monterGrain(dom);
    expect(hote.firstElementChild?.tagName).toBe("SPAN");
    expect(hote.firstElementChild.style.willChange).toBe("");
  });
});
