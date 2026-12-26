import { describe, expect, test } from "bun:test";
import { blogPosts } from "./blog.ts";
import { accompagnement, accompagnementsSite, prestation, prixMensuel } from "./offre.ts";
import { lienArticle, pageCreationSite, pointAccompagnement } from "./page-creation-site.ts";
import { contentRoutes } from "./routes.ts";
import {
  contenuParPrestation,
  prixAffiche,
  servicePageLabels,
  servicePageSeo,
} from "./service-pages.ts";
import { siteConfig } from "./site.ts";

/**
 * LA PAGE DU SITE INTERNET, revenue le 2026-12-09 (décision d'Eliott) : ce que
 * contient un site, le déroulé, le prix de départ, les formules au mois qui le
 * suivent et la prise de rendez-vous.
 */
const SITE = prestation("site");
const CHEMIN = `/services/${SITE.slug}`;
const sections = [...pageCreationSite.sectionsAvant, ...pageCreationSite.sectionsApres];
const textes = [
  pageCreationSite.reassurance,
  ...sections.flatMap((s) => [
    s.titre,
    ...s.paragraphes,
    ...s.points.flatMap((p) => [p.titre, p.corps]),
    ...(s.liens?.items ?? []).flatMap((l) => [l.libelle, l.description]),
  ]),
  ...pageCreationSite.faq.items.flatMap((i) => [i.question, i.answer]),
];

describe("la page du site internet", () => {
  test("est publiée au sitemap et rattachée à la prestation site", () => {
    expect(CHEMIN).toBe("/services/creation-site-internet");
    expect(contentRoutes.map((r) => r.pathname)).toContain(CHEMIN);
    expect(contenuParPrestation.site).toBe(pageCreationSite);
    expect(contenuParPrestation.logiciel).toBeUndefined();
  });

  test("dit pour quoi le site est construit avant l'offre, le déroulé et les formules après", () => {
    expect(pageCreationSite.sectionsAvant.map((s) => s.id)).toEqual(["objectif"]);
    expect(pageCreationSite.sectionsApres.map((s) => s.id)).toEqual(["deroule", "accompagnements"]);
    const ids = sections.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("présente chaque formule au mois comme une offre, prix compris", () => {
    const formules = pageCreationSite.sectionsApres.find((s) => s.id === "accompagnements");
    expect(formules.points).toEqual(accompagnementsSite.map(pointAccompagnement));
    for (const a of accompagnementsSite) {
      const point = pointAccompagnement(a);
      expect(point.titre).toBe(`${a.nom} · ${prixMensuel(a)}`);
      expect(point.corps.startsWith(a.contenu)).toBe(true);
      // Le budget d'annonces n'est annoncé qu'aux formules qui en achètent.
      expect(point.corps.includes("Google, en plus")).toBe(a.budgetGoogle);
    }
  });

  test("donne le prix du site et de la maintenance dans sa FAQ", () => {
    const [cout, mensuel] = pageCreationSite.faq.items;
    expect(cout.answer.startsWith(prixAffiche(SITE))).toBe(true);
    expect(mensuel.answer).toContain(prixMensuel(accompagnement("maintenance")));
  });

  test("ne lie que des articles publiés", () => {
    const publies = new Set(blogPosts.map((p) => `/blog/${p.slug}`));
    for (const lien of sections.flatMap((s) => s.liens?.items ?? [])) {
      expect(publies.has(lien.href), lien.href).toBe(true);
    }
  });

  test("vouvoie, sans tiret cadratin ni durée de projet", () => {
    const tutoiement = /(?<![\p{L}’'])(?:tu|toi|ton|ta|tes|te)(?!\p{L})|(?<!\p{L})t’/iu;
    for (const texte of textes) {
      expect(tutoiement.test(texte), texte).toBe(false);
      expect(texte, texte).not.toMatch(/[—–]/u);
      expect(texte, texte).not.toMatch(/\d\s*(?:jours?|semaines?)\b/iu);
      expect(texte, texte).not.toMatch(/\bnous\b/iu);
    }
  });
});

describe("le prix affiché d'une prestation", () => {
  test("le site part de 3 000 € HT, une prestation sans plancher est sur devis", () => {
    expect(prixAffiche(SITE)).toBe("À partir de 3 000 € HT");
    const sansPlancher = { ...SITE, plancher: undefined };
    expect(prixAffiche(sansPlancher)).toBe(servicePageLabels.prixOffre);
    expect(prixAffiche(sansPlancher, servicePageLabels.chapoPrix)).toBe("Prix sur devis");
    expect(prixAffiche(SITE, servicePageLabels.chapoPrix)).toBe(prixAffiche(SITE));
  });

  test("la description de recherche du site porte son prix, dans la longueur d'un résultat", () => {
    const { description } = servicePageSeo.site;
    expect(description).toContain("3 000 € HT");
    expect(description.length).toBeGreaterThanOrEqual(120);
    expect(description.length).toBeLessThanOrEqual(160);
  });
});

describe("les menus mènent à la page du site", () => {
  test("en-tête, menu flottant et pied de page", () => {
    for (const menu of [siteConfig.nav, siteConfig.menuNav, siteConfig.footerNav]) {
      expect(menu.map((l) => l.href)).toContain(CHEMIN);
    }
  });
});

describe("liens vers le blog de la page site", () => {
  test("un article renommé ou dépublié casse la construction au lieu d'un lien mort", () => {
    expect(() => lienArticle("article-qui-n-existe-pas", "x")).toThrow("Article introuvable");
  });
});
