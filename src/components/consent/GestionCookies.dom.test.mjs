import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { JSDOM } from "jsdom";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";

import PageCookies, { metadata } from "@/app/(site)/cookies/page.tsx";
import { CHEMIN_PAGE_COOKIES, reglagesCookies as T } from "@/content/page-cookies";
import { CONSENT_STORAGE_KEY } from "@/lib/analytics/consent";
import { saveConsentChoices } from "@/lib/analytics/consent-store";
import {
  OPPOSITION_STORAGE_KEY,
  abonnerOpposition,
  ecrireOpposition,
  lireOpposition,
  oppositionServeur,
} from "@/lib/analytics/opposition";
import { ConsentPreferencesLink } from "./ConsentPreferencesLink";
import { CONSENT_OPEN_EVENT } from "./ConsentProvider";
import { GestionCookies } from "./GestionCookies";

/*
 * LA PAGE COOKIES (2026-12-09) : le visiteur y lit ce qui est déposé, accepte,
 * refuse ou change d'avis, et s'oppose à la mesure sans cookie. Le bloc lit le
 * même magasin que la bannière : un choix fait ici vaut partout.
 */
const GLOBAUX_DOM = ["self", "Node", "Element", "HTMLElement", "SVGElement", "Event", "getComputedStyle"];

function installerDom() {
  const dom = new JSDOM("<!doctype html><html><body></body></html>", {
    url: "http://localhost/cookies",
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
  for (const nom of GLOBAUX_DOM) globalThis[nom] = dom.window[nom];
  return {
    dom,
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

function bouton(texte) {
  return [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === texte);
}

function etat() {
  return document.querySelector('[aria-live="polite"]')?.textContent ?? "";
}

describe("opposition à la mesure sans cookie, hors navigateur", () => {
  it("ne lit ni n'écrit rien sans fenêtre", () => {
    const fenetre = globalThis.window;
    globalThis.window = undefined;
    try {
      expect(lireOpposition()).toBe(false);
      expect(() => ecrireOpposition(true)).not.toThrow();
      expect(oppositionServeur()).toBe(false);
    } finally {
      globalThis.window = fenetre;
    }
  });
});

describe("opposition à la mesure sans cookie, dans le navigateur", () => {
  let contexte;
  beforeEach(() => {
    contexte = installerDom();
  });
  afterEach(() => contexte.restaurer());

  it("se range dans le navigateur et prévient les abonnés", () => {
    let appels = 0;
    const desabonner = abonnerOpposition(() => {
      appels += 1;
    });
    ecrireOpposition(true);
    expect(localStorage.getItem(OPPOSITION_STORAGE_KEY)).toBe("1");
    expect(lireOpposition()).toBe(true);
    ecrireOpposition(false);
    expect(localStorage.getItem(OPPOSITION_STORAGE_KEY)).toBeNull();
    expect(lireOpposition()).toBe(false);
    expect(appels).toBe(2);

    // Un autre onglet : seule la clé de l'opposition réveille l'abonné.
    window.dispatchEvent(new window.StorageEvent("storage", { key: OPPOSITION_STORAGE_KEY }));
    window.dispatchEvent(new window.StorageEvent("storage", { key: "autre" }));
    expect(appels).toBe(3);

    desabonner();
    ecrireOpposition(true);
    window.dispatchEvent(new window.StorageEvent("storage", { key: OPPOSITION_STORAGE_KEY }));
    expect(appels).toBe(3);
  });

  it("stockage refusé : aucune erreur, le choix vaut pour la page", () => {
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      get() {
        throw new Error("SecurityError");
      },
    });
    let appels = 0;
    const desabonner = abonnerOpposition(() => {
      appels += 1;
    });
    expect(lireOpposition()).toBe(false);
    expect(() => ecrireOpposition(true)).not.toThrow();
    expect(appels).toBe(1);
    desabonner();
  });
});

describe("bloc « Votre choix » de la page Cookies", () => {
  let contexte;
  let racine;

  beforeEach(async () => {
    contexte = installerDom();
    const hote = document.createElement("div");
    document.body.append(hote);
    racine = createRoot(hote);
    await act(async () => racine.render(createElement(GestionCookies)));
  });

  afterEach(async () => {
    await act(async () => racine.unmount());
    contexte.restaurer();
  });

  it("dit qu'aucun choix n'est fait, puis suit le refus et l'accord", async () => {
    expect(etat()).toBe(T.etat.aucun);

    await act(async () => bouton(T.refuser)?.click());
    expect(etat()).toMatch(/^Choix du \d{1,2} \S+ \d{4} : /u);
    expect(etat()).toContain(T.etat.refuse);
    expect(JSON.parse(localStorage.getItem(CONSENT_STORAGE_KEY) ?? "{}").choices).toEqual({
      analytics: false,
      replay: false,
    });

    // « Accepter » vaut pour les deux finalités, comme dans la bannière.
    await act(async () => bouton(T.accepter)?.click());
    expect(etat()).toContain(T.etat.accepteAvecRejeu);

    await act(async () => saveConsentChoices({ analytics: true, replay: false }));
    expect(etat()).toContain(T.etat.accepte);
  });

  it("« Réglages détaillés » rouvre le panneau de la bannière", async () => {
    let ouvertures = 0;
    window.addEventListener(CONSENT_OPEN_EVENT, () => {
      ouvertures += 1;
    });
    await act(async () => bouton(T.reglages)?.click());
    expect(ouvertures).toBe(1);
  });

  it("l'interrupteur exclut ce navigateur de la mesure, et l'y remet", async () => {
    const interrupteur = document.querySelector('[role="switch"]');
    expect(interrupteur?.getAttribute("aria-checked")).toBe("true");
    expect(document.body.textContent).toContain(T.opposition.actif);

    await act(async () => interrupteur?.click());
    expect(localStorage.getItem(OPPOSITION_STORAGE_KEY)).toBe("1");
    expect(interrupteur?.getAttribute("aria-checked")).toBe("false");
    expect(document.body.textContent).toContain(T.opposition.oppose);

    await act(async () => interrupteur?.click());
    expect(localStorage.getItem(OPPOSITION_STORAGE_KEY)).toBeNull();
  });
});

describe("rendu serveur et page /cookies", () => {
  it("attend la lecture du navigateur avant de dire le choix", () => {
    expect(renderToStaticMarkup(createElement(GestionCookies))).toContain(T.etat.attente);
  });

  it("la page monte le bloc au-dessus du texte, sous son adresse canonique", async () => {
    expect(metadata.alternates?.canonical).toBe(CHEMIN_PAGE_COOKIES);
    const element = await PageCookies();
    expect(element.props.document.seo.title).toBe(metadata.title.absolute);
    expect(element.props.avant.type).toBe(GestionCookies);
    expect(element.props.site).toBeTruthy();
  });

  it("le lien « Cookies » du pied de page mène à la page", () => {
    const html = renderToStaticMarkup(createElement(ConsentPreferencesLink, { className: "lien" }));
    expect(html).toContain(`href="${CHEMIN_PAGE_COOKIES}"`);
    expect(html).toContain('class="lien"');
  });
});
