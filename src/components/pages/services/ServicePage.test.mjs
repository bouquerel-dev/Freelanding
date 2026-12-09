import { afterEach, describe, expect, it } from "bun:test";
import { createElement } from "react";
import { renderToReadableStream, renderToStaticMarkup } from "react-dom/server";

import { herosPages } from "@/content/heros-pages";
import { accompagnementsSite, prestation, prestations, prixMensuel } from "@/content/offre";
import { pageCreationSite, pointAccompagnement } from "@/content/page-creation-site";
import { pageLogicielCaen } from "@/content/page-logiciel-caen";
import { pagesSecteur } from "@/content/pages-secteur";
import { pagesTheme } from "@/content/pages-theme";
import { marchesFilAriane, prixAffiche, servicePageLabels } from "@/content/service-pages";
import { content } from "@/lib/content";
import { PageTheme } from "./PageTheme";
import { FilAriane, ServicePage } from "./ServicePage";

/**
 * Le fil d'Ariane a quitté le héros pour le PIED de page le 2026-10-16 : il
 * clôt `<main>`, en casse normale, séparé par `›`. `ServicePage` et `PageTheme`
 * sont des composants SERVEUR sans hook : on les appelle directement et on lit
 * l'arbre JSX rendu, sans exécuter les composants qu'il contient.
 */
function enfants(noeud) {
  const liste = noeud?.props?.children;
  if (liste === undefined || liste === null) return [];
  return (Array.isArray(liste) ? liste.flat(Infinity) : [liste]).filter(
    (enfant) => enfant !== null && enfant !== undefined && typeof enfant !== "boolean",
  );
}

function trouve(noeud, predicat) {
  if (!noeud || typeof noeud !== "object") return null;
  if (predicat(noeud)) return noeud;
  for (const enfant of enfants(noeud)) {
    const resultat = trouve(enfant, predicat);
    if (resultat) return resultat;
  }
  return null;
}

const principal = (arbre) => trouve(arbre, (noeud) => noeud.type === "main");
const dernier = (noeud) => enfants(noeud).at(-1);

describe("FilAriane", () => {
  const marches = [
    { libelle: "Accueil", href: "/" },
    { libelle: "Prestations", href: "/#services" },
    { libelle: "Logiciel métier" },
  ];
  const html = renderToStaticMarkup(createElement(FilAriane, { marches }));

  it("est un nav nommé, chaque marche liée sauf la page courante", () => {
    expect(html).toMatch(new RegExp(`^<nav aria-label="${servicePageLabels.filAriane.intitule}"`));
    expect(html).toContain('href="/"');
    expect(html).toContain('href="/#services"');
    expect(html).toMatch(/<span aria-current="page"[^>]*>Logiciel métier<\/span><\/li><\/ol>/);
    expect(html.match(/aria-current/g)).toHaveLength(1);
  });

  it("sépare les marches par ›, décoratif, jamais avant la première", () => {
    expect(servicePageLabels.filAriane.separateur).toBe("›");
    expect(html.match(/<span aria-hidden="true">›<\/span>/g)).toHaveLength(marches.length - 1);
    expect(html).toMatch(/<ol[^>]*><li[^>]*><a[^>]*href="\/"/);
  });
});

describe("ServicePage, fil d'Ariane en pied de page", async () => {
  const site = await content.getSiteConfig();
  // Le logiciel métier ouvre la liste ; le site le suit depuis le 2026-12-09.
  const [logiciel] = prestations;
  const heroLogiciel = herosPages.prestations["logiciel-metier"];

  afterEach(() => {
    herosPages.prestations["logiciel-metier"] = heroLogiciel;
  });

  it("clôt <main> sur la page de prestation", () => {
    expect(prestations.map((p) => p.slug)).toEqual(["logiciel-metier", "creation-site-internet"]);
    const main = principal(ServicePage({ prestation: logiciel, site }));
    const fil = dernier(main);
    expect(fil.type).toBe(FilAriane);
    expect(fil.props.marches).toEqual(marchesFilAriane(logiciel, undefined));
    // Plus aucun fil dans le héros.
    const enTete = trouve(main, (noeud) => noeud.type === "section");
    expect(trouve(enTete, (noeud) => noeud.type === FilAriane)).toBeNull();
  });

  it("prolonge le fil d'une page secteur, l'omet sur une page de ville", () => {
    const secteur = pagesSecteur[0];
    const filSecteur = dernier(principal(ServicePage({ prestation: logiciel, site, local: secteur })));
    expect(filSecteur.type).toBe(FilAriane);
    expect(filSecteur.props.marches).toEqual(marchesFilAriane(logiciel, secteur));

    const mainCaen = principal(ServicePage({ prestation: logiciel, site, local: pageLogicielCaen }));
    expect(trouve(mainCaen, (noeud) => noeud.type === FilAriane)).toBeNull();
  });

  it("divise la hauteur du héros par le zoom, avec ou sans photo", () => {
    const avecPhoto = trouve(
      principal(ServicePage({ prestation: logiciel, site })),
      (noeud) => noeud.type === "section",
    );
    expect(avecPhoto.props.className).toContain("min-h-[calc(85svh/var(--zoom-ecran,1))]");
    expect(avecPhoto.props.className).toContain("tablet:min-h-[calc(70svh/var(--zoom-ecran,1))]");

    herosPages.prestations["logiciel-metier"] = undefined;
    const sansPhoto = trouve(
      principal(ServicePage({ prestation: logiciel, site })),
      (noeud) => noeud.type === "section",
    );
    expect(sansPhoto.props.className).toContain("min-h-[calc(70svh/var(--zoom-ecran,1))]");
    expect(sansPhoto.props.className).not.toContain("85svh");
  });
});

describe("PageTheme, fil d'Ariane en pied de page", async () => {
  const site = await content.getSiteConfig();

  it("clôt <main> quand la page a un fil, et seulement là", () => {
    const avecFil = pagesTheme.find((page) => page.filAriane);
    const fil = dernier(principal(PageTheme({ page: avecFil, site })));
    expect(fil.type).toBe(FilAriane);
    expect(fil.props.marches).toEqual(avecFil.filAriane);

    const sansFil = { ...avecFil, filAriane: undefined };
    const main = principal(PageTheme({ page: sansFil, site }));
    expect(trouve(main, (noeud) => noeud.type === FilAriane)).toBeNull();
  });

  it("divise la hauteur du héros par le zoom", () => {
    const main = principal(PageTheme({ page: pagesTheme[0], site }));
    const enTete = trouve(main, (noeud) => noeud.type === "section");
    expect(enTete.props.className).toContain("min-h-[calc(70svh/var(--zoom-ecran,1))]");
  });
});

/**
 * LA PAGE DU SITE INTERNET (2026-12-09) : le même gabarit que le logiciel, avec
 * son prix de départ, ses sections, ses formules au mois et sa FAQ. Le rendu
 * passe par un flux, parce que le pied de page est un composant asynchrone.
 */
async function rendre(element) {
  const flux = await renderToReadableStream(element);
  await flux.allReady;
  return new Response(flux).text();
}

/** Le contenu de `<main>`, sans l'en-tête, le pied de page ni le menu flottant. */
const dansMain = (html) => html.slice(html.indexOf("<main"), html.indexOf("</main>"));

describe("ServicePage du site internet", async () => {
  const site = await content.getSiteConfig();
  const pageSite = await rendre(ServicePage({ prestation: prestation("site"), site }));
  const mainSite = dansMain(pageSite);
  const mainLogiciel = dansMain(await rendre(ServicePage({ prestation: prestation("logiciel"), site })));

  it("affiche le prix de départ dans le héros et dans l'offre", () => {
    const prix = prixAffiche(prestation("site"));
    expect(prix).toBe("À partir de 3 000 € HT");
    expect(mainSite.split(prix).length - 1).toBeGreaterThanOrEqual(2);
    expect(mainSite).not.toContain(servicePageLabels.chapoPrix);
    expect(mainSite).toContain(pageCreationSite.reassurance);
  });

  it("pose ses sections autour de l'offre, dans l'ordre", () => {
    const ordre = [
      ...pageCreationSite.sectionsAvant.map((s) => `data-section="secteur-${s.id}"`),
      'data-section="packs"',
      ...pageCreationSite.sectionsApres.map((s) => `data-section="secteur-${s.id}"`),
      'data-section="sur-mesure"',
    ];
    const positions = ordre.map((marque) => mainSite.indexOf(marque));
    for (const position of positions) expect(position).toBeGreaterThan(-1);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  });

  it("présente chaque formule au mois avec son prix, et sa propre FAQ", () => {
    for (const a of accompagnementsSite) expect(mainSite).toContain(pointAccompagnement(a).titre);
    for (const item of pageCreationSite.faq.items) expect(mainSite).toContain(item.question);
  });

  it("mène au rendez-vous sujet « site », jamais « logiciel »", () => {
    const liens = [...mainSite.matchAll(/href="(\/rdv[^"]*)"/g)].map((m) => m[1]);
    expect(liens.length).toBeGreaterThanOrEqual(2);
    for (const lien of liens) expect(lien).toBe("/rdv?sujet=site");
  });

  it("laisse le logiciel sur devis, sans aucune section ni aucun prix du site", () => {
    expect(mainLogiciel).toContain(servicePageLabels.chapoPrix);
    expect(mainLogiciel).toContain(servicePageLabels.prixOffre);
    expect(mainLogiciel).not.toMatch(/€ HT/u);
    expect(mainLogiciel).not.toContain('data-section="secteur-objectif"');
    for (const a of accompagnementsSite) expect(mainLogiciel).not.toContain(prixMensuel(a));
    const liens = [...mainLogiciel.matchAll(/href="(\/rdv[^"]*)"/g)].map((m) => m[1]);
    for (const lien of liens) expect(lien).toBe("/rdv?sujet=logiciel");
  });
});
