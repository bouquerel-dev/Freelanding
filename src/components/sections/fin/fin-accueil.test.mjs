import { describe, expect, it } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { homeContent } from "@/content/home";
import { faqItems } from "@/content/faq";
import { siteConfig } from "@/content/site";
import { aboutContent } from "@/content/about";
import { PROMESSE_DELAI } from "@/lib/contact/emails";
import { WhyUsSection } from "../WhyUsSection";
import { FaqSection } from "../FaqSection";
import { TitreLarge } from "../demi/TitreDemi";
import { AplatChiffres } from "./AplatChiffres";

/**
 * La fin de l'accueil en schémas (2026-12-04), rendue côté serveur. Ce que ces
 * tests gardent : chaque bloc tient quand une donnée facultative manque
 * (semaine, repères, phrase d'appui, titre, surtitre, bouton), le titre large
 * rend une ou plusieurs lignes, et le chiffre de « L'IA fait le sale boulot »
 * mène au rendez-vous par le grand bouton, ailleurs par un lien simple.
 */
const rendre = (type, props) => renderToStaticMarkup(createElement(type, props));

describe("TitreLarge", () => {
  it("rend chaque ligne quand il y en a plusieurs, et la taille demandée", () => {
    const html = rendre(TitreLarge, { lignes: ["Une ligne", "Deux lignes"], encre: "text-foreground", taille: "text-[64px]" });
    expect(html.startsWith("<h2")).toBe(true);
    expect(html).toContain("Une ligne");
    expect(html).toContain("Deux lignes");
    expect(html).toContain("text-[64px]");
    expect(html).toContain("text-foreground");
  });

  it("rend une seule ligne en texte, et un titre vide sans ligne", () => {
    expect(rendre(TitreLarge, { lignes: ["Seule"], encre: "e", taille: "t" })).toContain("Seule");
    expect(rendre(TitreLarge, { lignes: [], encre: "e", taille: "t" })).toContain("<h2");
  });
});

describe("L'IA fait le sale boulot, variantes", () => {
  const { whyUs } = homeContent;

  it("un lien vers /rdv devient le grand bouton de rendez-vous", () => {
    const html = rendre(WhyUsSection, { whyUs: { ...whyUs, ctas: [{ label: "Prendre rendez-vous", href: "/rdv" }] } });
    expect(html).toContain('href="/rdv"');
    expect(html).toContain("Prendre rendez-vous");
  });

  it("un lien interne qui n'est pas le rendez-vous reste un lien simple, sans nouvel onglet", () => {
    const html = rendre(WhyUsSection, { whyUs: { ...whyUs, ctas: [{ label: "Voir le code", href: "/realisations" }] } });
    expect(html).toContain('href="/realisations"');
    expect(html).not.toContain('target="_blank"');
  });

  it("un lien externe s'ouvre dans un nouvel onglet", () => {
    const html = rendre(WhyUsSection, {
      whyUs: { ...whyUs, ctas: [{ label: "Voir le dépôt", href: "https://github.com/", external: true }] },
    });
    expect(html).toContain('href="https://github.com/"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
  });

  it("sans lien, le chiffre reste seul ; sans chiffre, pas de bandeau", () => {
    const sansLien = rendre(WhyUsSection, { whyUs: { ...whyUs, ctas: undefined } });
    expect(sansLien).toContain(whyUs.stats[0].label);
    expect(sansLien).not.toContain("/rdv");
    const sansChiffre = rendre(WhyUsSection, { whyUs: { ...whyUs, stats: [] } });
    expect(sansChiffre).not.toContain(whyUs.stats[0].label);
  });

  it("sans semaine, surtitre, intro ni lignes de titre, la section garde son titre et ses arguments", () => {
    const html = rendre(WhyUsSection, {
      whyUs: { ...whyUs, semaine: undefined, eyebrow: undefined, intro: undefined, titleLines: undefined },
    });
    expect(html).not.toContain("data-bloc");
    expect(html).not.toContain(whyUs.intro);
    expect(html).toContain(whyUs.points[0].titre);
    const sansTitre = rendre(WhyUsSection, { whyUs: { ...whyUs, titleLines: undefined, title: undefined } });
    expect(sansTitre).toContain("<h2");
  });
});

describe("Votre projet n'attend personne, variantes", () => {
  const { numbers } = homeContent;

  it("sans lignes, le titre retombe sur le titre entier, ou sur rien", () => {
    expect(rendre(AplatChiffres, { numbers: { ...numbers, titleLines: undefined }, autour: "bg-background" })).toContain(
      numbers.title,
    );
    const vide = rendre(AplatChiffres, { numbers: { ...numbers, titleLines: undefined, title: undefined }, autour: "x" });
    expect(vide).toContain("<h2");
  });

  it("sans phrase d'appui, les trois cases restent, sans case d'intro", () => {
    const html = rendre(AplatChiffres, { numbers: { ...numbers, intro: undefined }, autour: "bg-background" });
    expect((html.match(/<li/g) ?? []).length).toBe(3);
    expect(html).not.toContain(numbers.intro);
  });

  it("sans repères, pas de schéma de chiffres", () => {
    const html = rendre(AplatChiffres, { numbers: { ...numbers, reperes: undefined }, autour: "bg-background" });
    expect(html).not.toContain("<li");
    expect(html).toContain('data-section="numbers"');
  });

  it("aucun délai de réponse chiffré : ni dans les chiffres, ni dans l'appui, ni au pied de page", () => {
    const textes = [numbers.intro, ...numbers.stats.flatMap((s) => [s.value, s.label]), siteConfig.contact.responseTime];
    for (const texte of textes) expect(texte ?? "").not.toMatch(/24\s?h|heures ouvrées/u);
  });

  it("aucun délai chiffré ailleurs non plus : disponibilité, À propos, accusé de réception", () => {
    const textes = [
      siteConfig.availability.label,
      ...(siteConfig.availability.labelHighlights ?? []),
      ...aboutContent.stats.flatMap((s) => [s.value, s.label]),
      PROMESSE_DELAI,
    ];
    for (const texte of textes) expect(texte).not.toMatch(/24\s?h|heures ouvrées|abonnement/iu);
  });

  it("un chiffre public cite sa source, l'engagement n'en porte pas", () => {
    const html = rendre(AplatChiffres, { numbers, autour: "x" });
    const sources = numbers.stats.filter((s) => s.source);
    expect(sources).toHaveLength(2);
    for (const stat of sources) expect(html).toContain(stat.source);
  });

  it("un chiffre à préfixe garde son préfixe", () => {
    const stats = [{ ...numbers.stats[0], prefix: "+" }, ...numbers.stats.slice(1)];
    expect(rendre(AplatChiffres, { numbers: { ...numbers, stats }, autour: "x" })).toContain("<span>+</span>");
  });
});

describe("FAQ en grille, variantes", () => {
  it("ouverte depuis la section d'avant, sans filet", () => {
    const html = rendre(FaqSection, { faq: faqItems, disposition: "grille", fond: "bg-papier", autour: "bg-background" });
    expect(html).toContain('data-part="ouverture"');
    expect(html).not.toContain("bg-background/10");
  });

  it("sans surtitre ni bouton, garde le titre et les questions", () => {
    const html = rendre(FaqSection, { faq: faqItems, disposition: "grille", eyebrow: "", cta: null });
    expect(html).not.toContain(homeContent.faqSection.cta.label);
    for (const item of faqItems) expect(html).toContain(item.question.slice(0, 20));
  });
});
