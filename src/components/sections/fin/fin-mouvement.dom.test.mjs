import { afterAll, afterEach, describe, expect, it } from "bun:test";
import { JSDOM } from "jsdom";
import * as React from "react";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";

import { homeContent } from "@/content/home";

/**
 * Le mouvement GSAP de la fin de l'accueil (2026-12-04), monté dans jsdom.
 * Ce que ces tests gardent :
 *   - la semaine de « L'IA fait le sale boulot » part du dessin d'aujourd'hui
 *     et arrive, au défilement, à la semaine libérée (blocs de tâche réduits à
 *     la validation, temps client qui reprend la place) ; en mouvement réduit,
 *     elle est posée dans son état final ;
 *   - les dessins des chiffres partent vides au défilement, et sont posés dans
 *     leur état final en mouvement réduit ;
 *   - les vignettes des articles glissent dans leur cadre, sauf en mouvement
 *     réduit ;
 *   - un composant dont le nœud manque au moment de l'effet ne lance rien.
 *
 * GSAP retient la fenêtre au premier réveil : une seule fenêtre jsdom sert
 * tout le fichier, et les composants se chargent après elle.
 */
const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/", pretendToBeVisual: true });
const w = dom.window;
const nomsGlobaux = [
  "window",
  "document",
  "self",
  "HTMLElement",
  "SVGElement",
  "Element",
  "Node",
  "getComputedStyle",
  "requestAnimationFrame",
  "cancelAnimationFrame",
  "IntersectionObserver",
];
const precedent = Object.fromEntries(nomsGlobaux.map((nom) => [nom, globalThis[nom]]));

let reduit = false;
w.matchMedia = (q) => ({
  matches: q === "(prefers-reduced-motion: reduce)" ? reduit : q === "(prefers-reduced-motion: no-preference)" ? !reduit : false,
  addListener() {},
  removeListener() {},
  addEventListener() {},
  removeEventListener() {},
});

/** Tout est posé sous l'écran : chaque défilement part avant son début. */
w.HTMLElement.prototype.getBoundingClientRect = function boite() {
  return { left: 0, top: 2000, width: 0, height: 0, right: 0, bottom: 2000, x: 0, y: 2000 };
};

class IntersectionObserverFactice {
  observe() {}
  unobserve() {}
  disconnect() {}
}

for (const nom of nomsGlobaux) {
  if (nom === "IntersectionObserver") globalThis.IntersectionObserver = IntersectionObserverFactice;
  else if (nom === "requestAnimationFrame") globalThis.requestAnimationFrame = (rappel) => setTimeout(() => rappel(performance.now()), 16);
  else if (nom === "cancelAnimationFrame") globalThis.cancelAnimationFrame = (id) => clearTimeout(id);
  else if (nom === "getComputedStyle") globalThis.getComputedStyle = w.getComputedStyle.bind(w);
  else globalThis[nom] = w[nom] ?? w;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const { gsap } = await import("gsap");
const { ScrollTrigger } = await import("gsap/ScrollTrigger");
// Sous `bun test`, un fichier précédent a pu charger GSAP sans fenêtre : le
// réveil du ticker lui fait adopter celle de ce fichier.
gsap.ticker.wake();
const { SemaineLiberee } = await import("./SemaineLiberee");
const { ChiffresSchema } = await import("./ChiffresSchema");
const { RailArticles } = await import("./RailArticles");

let racine;

async function monter(type, props) {
  const hote = w.document.createElement("div");
  w.document.body.appendChild(hote);
  racine = createRoot(hote);
  await act(async () => racine.render(createElement(type, props)));
  await act(async () => new Promise((fin) => setTimeout(fin, 10)));
  return hote;
}

/**
 * Le prochain `useRef` rend une référence qui ne s'attache jamais : simule un
 * nœud absent au moment où l'effet s'exécute. Passe par le distributeur de
 * hooks de React, le seul point d'entrée commun à tous les composants.
 */
function refSansNoeud() {
  const internes = React.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
  let reel = internes.H;
  let arme = true;
  Object.defineProperty(internes, "H", {
    configurable: true,
    get() {
      if (!arme || !reel) return reel;
      return new Proxy(reel, {
        get(cible, cle) {
          if (cle !== "useRef") return cible[cle];
          return () => {
            arme = false;
            return {
              get current() {
                return null;
              },
              set current(_noeud) {},
            };
          };
        },
      });
    },
    set(valeur) {
      reel = valeur;
    },
  });
  return () => Object.defineProperty(internes, "H", { configurable: true, writable: true, enumerable: true, value: reel });
}

afterEach(async () => {
  await act(async () => racine?.unmount());
  racine = undefined;
  reduit = false;
  w.document.body.innerHTML = "";
});

afterAll(() => {
  // ScrollTrigger et le ticker de GSAP tourneraient jusqu'à la fin du process,
  // sur les horloges des fichiers suivants.
  ScrollTrigger.disable();
  gsap.ticker.sleep();
  Object.assign(globalThis, precedent);
});

const semaine = homeContent.whyUs.semaine;
const blocs = (hote) => [...hote.querySelectorAll("[data-bloc]")];
const croissances = (hote) => blocs(hote).map((b) => Number(b.style.flexGrow));
const apres = (hote) => blocs(hote).map((b) => Number(b.dataset.apres));
const opacite = (hote, selecteur) => hote.querySelector(selecteur).style.opacity;

describe("SemaineLiberee, semaine de bureau", () => {
  it("dessine cinq journées, chaque bloc de tâche fond à la validation, le temps client reprend le reste", async () => {
    const hote = await monter(SemaineLiberee, { semaine });
    expect(hote.querySelectorAll("[data-jours] > li")).toHaveLength(5);
    expect(hote.textContent).toContain(semaine.jours[0]);
    expect(hote.textContent).toContain(semaine.taches[0]);
    const libelles = hote.querySelectorAll("[data-libelle]");
    expect(libelles.length).toBe(hote.querySelectorAll("[data-valide]").length);
    // Lundi : tâche 30, client 45, tâche 25 ; après : 1,6 / 96,8 / 1,6.
    const lundi = [...hote.querySelector("[data-jours] > li").querySelectorAll("[data-bloc]")];
    expect(lundi.map((b) => Number(b.dataset.apres))).toEqual([1.6, 96.8, 1.6]);
    // Chaque journée garde son total de 100 après le défilement.
    for (const li of hote.querySelectorAll("[data-jours] > li")) {
      const total = [...li.querySelectorAll("[data-bloc]")].reduce((t, b) => t + Number(b.dataset.apres), 0);
      expect(total).toBeCloseTo(100, 6);
    }
  });

  it("sans nom de jour, la journée reste dessinée sans libellé", async () => {
    const hote = await monter(SemaineLiberee, { semaine: { ...semaine, jours: [] } });
    expect(hote.querySelectorAll("[data-jours] > li")).toHaveLength(5);
    expect(hote.querySelector("[data-jours] > li > span").textContent).toBe("");
  });
});

describe("SemaineLiberee, mouvement", () => {
  it("au défilement, part de la semaine d'aujourd'hui et arrive à la semaine libérée", async () => {
    const hote = await monter(SemaineLiberee, { semaine });
    const depart = croissances(hote);
    expect(depart.slice(0, 3)).toEqual([30, 45, 25]);
    const [st] = ScrollTrigger.getAll();
    expect(st).toBeDefined();
    expect(st.trigger).toBe(hote.querySelector("[data-jours]"));
    // Un déclencheur lié à une timeline ne calcule ses bornes qu'au premier
    // tour d'horloge passé 0,01 s après sa création, et ce calcul ramène la
    // timeline à la position de défilement (0, la semaine est sous l'écran).
    // Si ce tour tombe après le `progress(1)`, la fin est effacée : le
    // navigateur l'a fait au chargement, le test le fait ici avant d'avancer.
    ScrollTrigger.refresh();
    await act(async () => {
      st.animation.progress(1);
      // Les tweens « to » rendent leur premier état en différé (lazy), vidé à
      // la fin d'un tour d'horloge : sans ce tour forcé, le résultat dépend
      // de l'état de l'horloge laissé par les autres fichiers de test.
      gsap.ticker.tick();
    });
    const fin = croissances(hote);
    apres(hote).forEach((attendu, i) => expect(fin[i]).toBeCloseTo(attendu, 3));
    expect(opacite(hote, "[data-libelle]")).toBe("0");
    expect(opacite(hote, "[data-valide]")).toBe("1");
    expect(opacite(hote, '[data-etat="0"]')).toBe("0.35");
    expect(opacite(hote, '[data-etat="1"]')).toBe("1");
    expect(hote.querySelector("[data-curseur]").style.transform).toContain("translate(100%");
  });

  it("au démontage, le déclencheur disparaît et la semaine revient à son dessin d'origine", async () => {
    const hote = await monter(SemaineLiberee, { semaine });
    const [st] = ScrollTrigger.getAll();
    await act(async () => {
      st.animation.progress(1);
    });
    const premier = blocs(hote)[0];
    await act(async () => racine.unmount());
    racine = undefined;
    expect(ScrollTrigger.getAll()).toHaveLength(0);
    expect(Number(premier.style.flexGrow)).toBe(30);
  });

  it("en mouvement réduit, la semaine libérée est posée d'emblée, sans défilement", async () => {
    reduit = true;
    const hote = await monter(SemaineLiberee, { semaine });
    expect(ScrollTrigger.getAll()).toHaveLength(0);
    const poses = croissances(hote);
    apres(hote).forEach((attendu, i) => expect(poses[i]).toBeCloseTo(attendu, 3));
    expect(opacite(hote, "[data-libelle]")).toBe("0");
    expect(opacite(hote, "[data-valide]")).toBe("1");
    expect(opacite(hote, '[data-etat="0"]')).toBe("0.35");
    expect(opacite(hote, '[data-etat="1"]')).toBe("1");
    expect(hote.querySelector("[data-curseur]").style.transform).toContain("translate(100%");
  });

  it("sans nœud au moment de l'effet, n'anime rien", async () => {
    const restaurer = refSansNoeud();
    try {
      const hote = await monter(SemaineLiberee, { semaine });
      expect(croissances(hote).slice(0, 3)).toEqual([30, 45, 25]);
      expect(ScrollTrigger.getAll()).toHaveLength(0);
    } finally {
      restaurer();
    }
  });
});

describe("ChiffresSchema, dessins", () => {
  const { stats, reperes } = homeContent.numbers;
  const transformation = (hote, attribut) => hote.querySelector(`[${attribut}]`).style.transform;

  it("au défilement, les barres de chargement partent vides, les feuilles éparpillées, la barre IA à 100/134", async () => {
    const hote = await monter(ChiffresSchema, { stats, reperes });
    expect(transformation(hote, "data-rapide")).toContain("scale(0, 1)");
    expect(transformation(hote, "data-lent")).toContain("scale(0, 1)");
    expect(transformation(hote, "data-feuille")).toContain("rotate(-9deg)");
    expect(transformation(hote, "data-avec")).toMatch(/scale\(0\.746\d*, 1\)/);
    expect(hote.querySelectorAll("[data-feuille]")).toHaveLength(6);
    expect(ScrollTrigger.getAll().length).toBeGreaterThan(0);
  });

  it("en mouvement réduit, les dessins restent dans leur état final, sans défilement", async () => {
    reduit = true;
    const hote = await monter(ChiffresSchema, { stats, reperes });
    for (const attribut of ["data-rapide", "data-lent", "data-feuille", "data-avec"]) expect(transformation(hote, attribut)).toBe("");
    expect(ScrollTrigger.getAll()).toHaveLength(0);
  });

  it("au démontage, les dessins reviennent à leur état final", async () => {
    const hote = await monter(ChiffresSchema, { stats, reperes });
    const avec = hote.querySelector("[data-avec]");
    await act(async () => racine.unmount());
    racine = undefined;
    expect(avec.style.transform).toBe("");
  });

  it("sans nœud au moment de l'effet, n'anime rien", async () => {
    const restaurer = refSansNoeud();
    try {
      const hote = await monter(ChiffresSchema, { stats, reperes });
      expect(transformation(hote, "data-rapide")).toBe("");
      expect(ScrollTrigger.getAll()).toHaveLength(0);
    } finally {
      restaurer();
    }
  });
});

describe("RailArticles, vignettes", () => {
  const posts = [1, 2].map((n) => ({
    slug: `article-${n}`,
    title: `Titre ${n}`,
    date: "2026-11-2" + n,
    cover: { src: `/images/a${n}.jpg`, alt: "", width: 800, height: 600 },
  }));
  const glisses = (hote) => [...hote.querySelectorAll("[data-glisse]")].map((image) => image.style.transform);

  it("chaque vignette glisse dans son cadre au défilement", async () => {
    const hote = await monter(RailArticles, { posts });
    const transforms = glisses(hote);
    expect(transforms).toHaveLength(2);
    for (const transform of transforms) expect(transform).toContain("-6%");
    expect(ScrollTrigger.getAll()).toHaveLength(2);
    await act(async () => racine.unmount());
    racine = undefined;
    expect(ScrollTrigger.getAll()).toHaveLength(0);
  });

  it("en mouvement réduit, rien ne bouge", async () => {
    reduit = true;
    const hote = await monter(RailArticles, { posts });
    expect(glisses(hote)).toEqual(["", ""]);
  });

  it("sans nœud au moment de l'effet, n'anime rien", async () => {
    const restaurer = refSansNoeud();
    try {
      const hote = await monter(RailArticles, { posts });
      expect(glisses(hote)).toEqual(["", ""]);
      expect(ScrollTrigger.getAll()).toHaveLength(0);
    } finally {
      restaurer();
    }
  });
});
