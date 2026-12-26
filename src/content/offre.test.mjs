import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  accompagnement,
  accompagnementsSite,
  aPartirDeHT,
  capitale,
  euros,
  PLANCHER_SITE,
  prestation,
  prestations,
  PRIX_AU_DEVIS,
  prixDEntree,
  prixMensuel,
  repereAgenceLogiciel,
  SUR_DEVIS,
} from "./offre.ts";
import { famillePrix, famillesPrix, fourchetteHT, prixEnUnePhrase, sectionPrix } from "./prix.ts";
import { services } from "./services.ts";
import { lienDevis } from "./tarifs.ts";
import { contentRoutes as routesTarifs } from "./routes.ts";
import { faqItems } from "./faq.ts";
import { homeContent } from "./home.ts";
import { uiLabels } from "./ui.ts";
import { contentRoutes } from "./routes.ts";
import {
  IDS_RENDEZ_VOUS,
  PARAM_SUJET,
  RDV_PAR_PRESTATION,
  lienRendezVous,
} from "./rendez-vous.ts";

/** Toutes les offres publiées : le logiciel métier et, depuis le 2026-12-09, le site. */
const OFFRES = [...prestations];

/** Les offres de l'accordéon de `/a-propos` : le logiciel seul, le site n'y entre pas. */
const OFFRES_ACCORDEON = OFFRES.filter((p) => services.some((s) => s.title === p.nom));

/**
 * LES PRIX VIENNENT DE DEUX MODULES, depuis le 2026-12-26 (Eliott : « Oui,
 * tout ») : `prix.ts` pour les fourchettes par exemple, `offre.ts` pour le prix
 * de départ du site et ses formules au mois. Aucun autre fichier n'en écrit.
 *
 * Les paliers à prix ferme du 2026-09-23 sont supprimés depuis le 2026-10-05.
 */

/** Le prix de départ de l'accordéon : le premier exemple de logiciel. */
const DEPART_LOGICIEL = aPartirDeHT(famillePrix("logiciel").exemples[0].bas);

/** Les noms des neuf paliers supprimés le 2026-10-05. */
const PALIERS_SUPPRIMES = [
  "La Landing",
  "Le Site Signature",
  "Site Signature",
  "L’Outil",
  "L'Outil",
  "Le Logiciel",
  "La Plateforme",
  "L’Assistant",
  "L’Intégration",
  "L’Automatisation",
];

describe("l'offre porte le prix de départ du site", () => {
  test("deux prestations, le logiciel métier et le site, aux slugs uniques", () => {
    // Une seule offre du 2026-10-31 au 2026-12-09, puis le site revient
    // (décision d'Eliott). L'intégration IA et le CTO n'existent toujours pas.
    expect(prestations.map((p) => p.id)).toEqual(["logiciel", "site"]);
    expect(prestation("logiciel").nom).toBe("Logiciel métier");
    expect(prestation("site").nom).toBe("Site internet");
    expect(prestation("site").slug).toBe("creation-site-internet");
    const slugs = prestations.map((p) => p.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  test("le logiciel part de 4 000 € HT, le site de 3 000 € HT", () => {
    // Décisions d'Eliott du 2026-12-26 pour le logiciel, du 2026-12-09 pour le site.
    expect(prixDEntree(prestation("logiciel"))).toBe(DEPART_LOGICIEL);
    expect(prixDEntree({ ...prestation("site"), plancher: undefined })).toBeUndefined();
    expect(PLANCHER_SITE).toBe(3000);
    expect(prestation("site").plancher).toBe(PLANCHER_SITE);
    expect(prixDEntree(prestation("site"))).toBe("à partir de 3\u00A0000\u00A0€\u00A0HT");
    expect(aPartirDeHT(PLANCHER_SITE)).toBe(prixDEntree(prestation("site")));
    expect(capitale(aPartirDeHT(PLANCHER_SITE))).toBe("À partir de 3\u00A0000\u00A0€\u00A0HT");
  });

  test("les formules au mois reprennent les montants du vault, et rien d'autre", () => {
    // `offre-grille-prix.md`, « ENTRÉES ET RÉCURRENT » : maintenance 90,
    // Visibilité (référencement local) 290, Google Ads seul 250, Croissance 690.
    expect(accompagnementsSite.map((a) => [a.id, a.mensuel])).toEqual([
      ["maintenance", 90],
      ["referencement", 290],
      ["google-ads", 250],
      ["croissance", 690],
    ]);
    expect(prixMensuel(accompagnement("referencement"))).toBe("290\u00A0€\u00A0HT par mois");
    // Seules les formules qui achètent des annonces annoncent le budget Google.
    expect(accompagnementsSite.filter((a) => a.budgetGoogle).map((a) => a.id)).toEqual([
      "google-ads",
      "croissance",
    ]);
    for (const a of accompagnementsSite) {
      expect(a.contenu.length, a.nom).toBeGreaterThan(60);
      expect(a.contenu, a.nom).not.toMatch(/\u20AC/u);
    }
    expect(() => accompagnement("inexistante")).toThrow();
  });

  test("les anciennes offres ne sont plus exportées", () => {
    // Un retour de l'intégration IA, du CTO ou du site vitrine passerait par
    // ce module : on le vérifie sur la source, commentaires retirés.
    const source = readFileSync(fileURLToPath(new URL("./offre.ts", import.meta.url)), "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, " ")
      .replace(/(^|[^:])\/\/[^\n]*/g, "$1 ");
    for (const nom of ["integrationIA", "ctoReferentIA", "CTO_QUATRE_JOURS", "repereAgenceSite", "PERIODES", "prixPlancher", "prixAffiche", "plancherSuivi", "tauxSuivi", "TAUX_SUIVI", "PLANCHER_SUIVI", "suiviMensuel"]) {
      expect(source, `« ${nom} » est revenu dans offre.ts`).not.toContain(nom);
    }
    expect(() => prestation("vitrine")).toThrow();
  });

  test("le projet est payé une fois : aucune offre n'est mensuelle", () => {
    for (const offre of OFFRES) {
      expect(offre.periode, `« ${offre.nom} » est un projet, payé une fois`).toBeUndefined();
    }
  });

  test("les repères d'agence restent ordonnés, source comprise", () => {
    expect(repereAgenceLogiciel.premierOutilMin).toBeLessThan(repereAgenceLogiciel.premierOutilMax);
    expect(repereAgenceLogiciel.premierOutilMax).toBeLessThan(repereAgenceLogiciel.mediane);
    expect(repereAgenceLogiciel.source.nom).toBe("La Fabrique du Net");
  });

  test("plus aucun palier : ni forfaits, ni prix ferme par forfait, ni délai", () => {
    for (const offre of OFFRES) {
      for (const champ of ["packs", "delai", "prix", "surMesure"]) {
        expect(champ in offre, `« ${offre.nom} » porte encore « ${champ} »`).toBe(false);
      }
    }
  });

  test("la phrase du prix ne porte aucun chiffre", () => {
    expect(SUR_DEVIS).toBe("sur devis");
    expect(PRIX_AU_DEVIS).toMatch(/devis/u);
    expect(PRIX_AU_DEVIS).not.toMatch(/\d/u);
  });

  test("chaque offre dit ce qui est compris et ce qui fait monter le prix", () => {
    for (const offre of OFFRES) {
      expect(offre.inclus.length, `« ${offre.nom} » ne dit rien de ce qui est compris`).toBeGreaterThan(2);
      expect(offre.faitMonter.length, `« ${offre.nom} » ne dit pas ce qui fait varier le prix`).toBeGreaterThan(2);
      expect(offre.horsOffre.length).toBeGreaterThan(20);
      // Une ligne ne peut pas être à la fois comprise et facteur de hausse.
      const lignes = [...offre.inclus, ...offre.faitMonter];
      expect(new Set(lignes).size, `ligne répétée dans « ${offre.nom} »`).toBe(lignes.length);
    }
  });

  test("aucune durée n'est annoncée dans l'offre", () => {
    // La date vit au devis. Un délai chiffré à côté d'un prix redonnait le
    // taux journalier en une division, et il engageait sur une durée que
    // la complexité du projet décide.
    const textes = OFFRES.flatMap((p) => [
      p.resume ?? "",
      p.horsOffre,
      ...p.inclus,
      ...p.faitMonter,
    ]);
    for (const texte of textes) {
      expect(/\d\s*(?:jours?|semaines?|mois)\b|jours? ouvrés?/iu.test(texte), texte).toBe(false);
    }
  });
});

/**
 * LES PALIERS SUPPRIMÉS NE REVIENNENT PAS, ni dans le code, ni dans les textes.
 * Le test lit `src/` entier, commentaires retirés : un nom de palier resté dans
 * une chaîne (une FAQ, un article, un libellé) promettrait au visiteur un
 * forfait qui n'existe plus.
 */
/**
 * PLUS AUCUN TAUX JOURNALIER SUR LE SITE, même pour le critiquer (décision
 * d'Eliott du 2026-10-15). Le site parle de devis : un TJM, même cité en repoussoir, ramène le lecteur à un prix au temps passé.
 * Le test lit les sources de `src/content`, commentaires retirés.
 */
describe("aucun taux journalier dans src/content", () => {
  const racine = fileURLToPath(new URL("./", import.meta.url));
  const fichiers = readdirSync(racine, { recursive: true })
    .map(String)
    .filter((f) => /\.(ts|tsx|mdx|md)$/u.test(f));

  test("les fichiers de contenu sont bien lus", () => {
    expect(fichiers.length).toBeGreaterThan(20);
  });

  test("ni « TJM », ni « taux journalier », ni « tarif journalier », hors commentaires", () => {
    const motif = /\bTJM\b|taux journaliers?|tarifs? journaliers?/iu;
    const fautifs = [];
    for (const f of fichiers) {
      const source = readFileSync(join(racine, f), "utf8")
        .replace(/\/\*[\s\S]*?\*\//g, " ")
        .replace(/(^|[^:])\/\/[^\n]*/g, "$1 ");
      const trouve = source.match(motif);
      if (trouve) fautifs.push(`${f} : ${trouve[0]}`);
    }
    expect(fautifs).toEqual([]);
  });
});

/**
 * LE VISITEUR EST VOUVOYÉ (décision d'Eliott du 2026-10-15) dans l'offre et la
 * FAQ, qui se rendent sur toutes les pages de prestation.
 */
describe("l'offre et la FAQ vouvoient", () => {
  test("aucun tutoiement dans l'offre ni dans la FAQ", () => {
    const tutoiement = /(?<![\p{L}’'])(?:tu|toi|ton|ta|tes|te)(?!\p{L})|(?<!\p{L})t’/iu;
    const textes = [
      ...OFFRES.flatMap((p) => [
        p.resume ?? "",
        p.horsOffre,
        ...p.inclus,
        ...p.faitMonter,
      ]),
      ...faqItems.flatMap((f) => [f.question, f.answer]),
    ];
    for (const texte of textes) {
      expect(tutoiement.test(texte), `tutoiement : ${texte}`).toBe(false);
    }
  });

  test("la réponse prix de la FAQ cite le repère d'agence, sa source et sa date", () => {
    const reponse = faqItems.find((f) => /Combien coûte un projet/u.test(f.question))?.answer;
    // À livrable égal : le premier outil d'une agence, jamais sa médiane.
    expect(reponse).toContain(euros(repereAgenceLogiciel.premierOutilMin));
    expect(reponse).toContain(euros(repereAgenceLogiciel.premierOutilMax));
    expect(reponse).not.toContain("médiane");
    expect(reponse).toContain(repereAgenceLogiciel.source.nom);
    expect(reponse).toContain(repereAgenceLogiciel.source.releve);
  });
});

describe("aucun nom de palier ne reste dans src/", () => {
  const racine = fileURLToPath(new URL("../", import.meta.url));
  const fichiers = readdirSync(racine, { recursive: true })
    .map(String)
    .filter((f) => /\.(ts|tsx|mdx)$/u.test(f));

  test("les fichiers sources sont bien lus", () => {
    expect(fichiers.length).toBeGreaterThan(50);
  });

  test("aucun des neuf noms de palier, hors commentaires", () => {
    const fautifs = [];
    for (const f of fichiers) {
      const source = readFileSync(join(racine, f), "utf8")
        .replace(/\/\*[\s\S]*?\*\//g, " ")
        .replace(/(^|[^:])\/\/[^\n]*/g, "$1 ");
      for (const nom of PALIERS_SUPPRIMES) {
        if (source.includes(nom)) fautifs.push(`${f} : ${nom}`);
      }
    }
    expect(fautifs).toEqual([]);
  });
});

describe("le site dit partout les mêmes prix, et que le devis les fixe", () => {
  test("l'accordéon porte le logiciel à son prix de départ, et pas le site", () => {
    expect(OFFRES_ACCORDEON.map((p) => p.id)).toEqual(["logiciel"]);
    for (const p of OFFRES_ACCORDEON) {
      expect(services.find((s) => s.title === p.nom).price).toBe(DEPART_LOGICIEL);
    }
    // Le prix du site ne se lit que sur sa page : l'accordéon ne le porte pas.
    expect(services.some((s) => s.title === prestation("site").nom)).toBe(false);
  });

  test("chaque prestation a une page SEO déclarée au manifeste, et À propos n’y mène pas", () => {
    // Une page dédiée absente du manifeste ne serait annoncée à aucun moteur.
    // C'est exactement l'erreur qui avait laissé huit URL mortes et zéro article
    // réel dans le sitemap, découverte le 2026-08-27.
    const chemins = contentRoutes.map((r) => r.pathname);
    for (const p of prestations) {
      const attendu = `/services/${p.slug}`;
      expect(chemins, `${attendu} manque au manifeste`).toContain(attendu);
      expect(services.find((s) => s.title === p.nom)?.cta?.href).not.toBe(attendu);
    }
  });

  test("les pages des offres retirées sont sorties du manifeste", () => {
    const chemins = contentRoutes.map((r) => r.pathname);
    for (const retire of [
      "/services/site-vitrine",
      "/services/site-vitrine/prix",
      "/services/site-vitrine/artisans",
      "/services/cto-referent-ia",
      "/creation-site-internet-caen",
    ]) {
      expect(chemins, `${retire} est revenu au manifeste`).not.toContain(retire);
    }
  });

  test("chaque ligne mène à la prise de rendez-vous, sujet présélectionné", () => {
    /*
     * CE QUI EST ARRIVÉ SANS CE TEST. La prise de rendez-vous existait,
     * fonctionnait et affichait les vrais créneaux Cal.com, et AUCUN lien du
     * site n'y menait : zéro occurrence de `#rendez-vous` dans tout `src/`, en
     * dehors de la déclaration de l'ancre elle-même. Le seul chemin était
     * d'ouvrir `/contact` et de descendre 2 300 px en traversant un formulaire
     * de contact complet, qui est son concurrent direct.
     *
     * LE PIÈGE QU'IL GARDE : la correspondance n'est PAS l'identité. La
     * prestation « vitrine » se réserve sous le sujet « site », et une adresse
     * composée avec le mauvais identifiant ne casse rien de visible — le sujet
     * inconnu est ignoré en silence et le visiteur retombe sur un sélecteur
     * vide, exactement comme s'il n'avait cliqué sur rien.
     */
    for (const s of services) {
      expect(s.rdvHref, `« ${s.title} » n'a pas de point d'arrivée`).toBeDefined();
      const url = new URL(s.rdvHref, "https://exemple.fr");
      expect(url.pathname).toBe("/rdv");
      const sujet = url.searchParams.get(PARAM_SUJET);
      expect(IDS_RENDEZ_VOUS, `sujet inconnu sur « ${s.title} » : ${sujet}`).toContain(
        sujet,
      );
    }
    // La prestation passe par la table, jamais par son propre identifiant.
    for (const p of OFFRES_ACCORDEON) {
      const presta = services.find((s) => s.title === p.nom);
      expect(presta.rdvHref).toBe(lienRendezVous(RDV_PAR_PRESTATION[p.id]));
    }
    expect(RDV_PAR_PRESTATION.logiciel).toBe("logiciel");
    expect(RDV_PAR_PRESTATION.site).toBe("site");
    // Logiciel, site, IA, autre (« decouverte »), puis les rendez-vous de clients.
    expect([...IDS_RENDEZ_VOUS]).toEqual(["logiciel", "site", "ia", "decouverte", "point-rapide", "demonstration", "proposition", "point-d-etape"]);
  });

  test("le libellé ne double pas le préfixe du prix", () => {
    expect(uiLabels.services.priceLabel).not.toMatch(/(à partir de|dès|from)\s*$/i);
    for (const s of services) {
      // Le libellé « Prix : » précède « à partir de 4 000 € HT ».
      expect(s.price.match(/à partir de/giu), s.title).toHaveLength(1);
    }
  });

  test("la réponse prix de la FAQ donne les étendues et dit que le devis fixe le prix", () => {
    const reponse = faqItems.find((f) => /Combien coûte un projet/u.test(f.question))?.answer;
    expect(reponse).toContain(prixEnUnePhrase());
    expect(reponse).toContain(PRIX_AU_DEVIS);
  });

  test("aucun montant en euros n'est écrit à la main dans la FAQ", () => {
    // CE TEST LIT LE FICHIER SOURCE, pas le texte rendu, et c'est tout son
    // intérêt. Le test au-dessus compare les montants RENDUS à ceux du module :
    // il attrape une divergence, mais seulement après coup, et seulement pour
    // les prestations qu'il connaît. Un montant écrit en dur qui se trouve être
    // juste le jour où on l'écrit passe entre les mailles, et ne se déclare que
    // le jour où le curseur bouge — c'est-à-dire au pire moment, en production.
    //
    // C'EST ARRIVÉ, et l'en-tête de `offre.ts` le raconte : les prix vivaient à
    // la fois dans `services.ts` et dans `pricing.ts`, et ils ont divergé sans
    // que rien ne le signale. La réponse « combien ça coûte » de la FAQ portait
    // encore trois montants à la main au 2026-09-01, plus les quatre chiffres
    // du suivi : le dernier endroit du site où un prix existait en double.
    //
    // Le motif ne vise QUE les montants en euros. Les pourcentages restent
    // permis : l'échéancier 40 / 30 / 30 est une règle de facturation, pas un
    // prix, et il ne dérive de rien.
    const source = readFileSync(
      fileURLToPath(new URL("./faq.ts", import.meta.url)),
      "utf8",
    );
    const montantEnDur = /\d[\d\u00A0\u202F ]*\u20AC/gu;
    const trouves = source.match(montantEnDur) ?? [];
    expect(
      trouves,
      `un montant en euros est écrit à la main dans faq.ts : ${trouves.join(", ")}. ` +
        "Un prix d'Eliott vient de `prix.ts`, un repère de marché d'`offre.ts`.",
    ).toEqual([]);
  });

  test("le suivi se chiffre au devis, sans taux ni montant", () => {
    const suivi = faqItems
      .map((item) => item.answer)
      .find((a) => /(?:suivi|maintenance) mensuel/iu.test(a));
    expect(suivi, "la réponse sur le suivi a disparu de la FAQ").toBeDefined();
    expect(suivi).toMatch(/devis/u);
    expect(suivi).not.toMatch(/\d\s*(?:%|\u20AC)/u);
  });

  test("la hausse possible du suivi est annoncée, et elle est bornée", () => {
    // Un forfait de suivi engage un prix sur une charge qui peut bouger. Sans
    // clause, la hausse arrive après coup, ce qui est le pire des cas. La clause
    // doit nommer son déclencheur ET dire que le client peut refuser, sinon elle
    // se lit comme « je peux augmenter quand je veux ».
    // LA RÉPONSE EST TROUVÉE PAR SA QUESTION, et non par un mot de son corps.
    // Le repérage précédent cherchait « infrastructure de votre projet » DANS
    // la réponse : reformuler la réponse en français courant, ce qui est le
    // but, faisait alors disparaître la clause aux yeux du test au lieu de la
    // faire échouer sur le fond. La question, elle, est l'identité de l'entrée.
    //
    // FUSIONNÉE LE 2026-09-24 dans « Que se passe-t-il après la mise en
    // ligne ? » : la FAQ passe à cinq entrées, la clause garde ses trois
    // engagements.
    const question = faqItems.find((item) =>
      /après la mise en service/i.test(item.question),
    );
    const clause = question?.answer;
    expect(question, "la clause de hausse du suivi a disparu de la FAQ").toBeDefined();
    expect(clause).toBeDefined();
    expect(clause, "la clause ne nomme pas son déclencheur").toMatch(
      /trafic|volume de données|hébergeur/i,
    );
    expect(clause, "la clause ne prévient pas avant la hausse").toMatch(
      /préviens avant|avant/i,
    );
    // VOUVOIEMENT depuis le 2026-10-15, décision d'Eliott. Ce qui est vérifié
    // n'est pas la formulation mais le fait que le client garde le droit de
    // dire non.
    expect(clause, "la clause ne laisse pas le client refuser").toMatch(
      /tant que vous n’avez pas dit oui|vous pouvez refuser/i,
    );
  });

  test("la FAQ répond à la question du délai sans publier de durée", () => {
    // La durée a quitté les forfaits le 2026-09-23 : le site ne publie
    // aucun délai chiffré. La FAQ dit où la date est écrite.
    const delai = faqItems.find((item) => /combien de temps/i.test(item.question));
    expect(delai, "la question du délai a disparu de la FAQ").toBeDefined();
    expect(delai.answer, "la réponse ne dit pas où la date est écrite").toMatch(/devis/i);
    expect(
      /\d\s*(?:jours?|semaines?|mois)\b|\b(?:jours?|semaines?|mois)\s+ouvrés?\b/iu.test(
        delai.answer,
      ),
      `une durée chiffrée apparaît : ${delai.answer}`,
    ).toBe(false);
  });

  test("aucun prix n'est présenté comme un tarif à la journée", () => {
    // Le taux journalier n'existe plus dans le code du site depuis le passage
    // au prix ferme. Reste à garder le vocabulaire qui le réintroduirait.
    const vocabulaire = /taux journalier|\bTJM\b|par jour|\/\s*jour|à la journée/iu;
    const textes = [
      ...services.flatMap((s) => [s.title, s.price ?? "", ...s.body]),
      ...faqItems.flatMap((f) => [f.question, f.answer]),
      ...OFFRES.flatMap((p) => [p.resume ?? "", p.horsOffre, ...p.inclus, ...p.faitMonter]),
    ];
    for (const texte of textes) {
      expect(
        vocabulaire.test(texte),
        `un prix est présenté comme un tarif à la journée : ${texte}`,
      ).toBe(false);
    }
  });

  test("aucun « et plus » ni forfait ne reste dans l'offre publiée", () => {
    for (const p of OFFRES_ACCORDEON) {
      const presta = services.find((s) => s.title === p.nom);
      expect(presta.price).not.toMatch(/ et plus$/u);
      for (const ligne of presta.body) expect(ligne).not.toMatch(/\bforfaits?\b/iu);
    }
  });

  test("prestation() refuse un identifiant inconnu au lieu de rendre indéfini", () => {
    expect(() => prestation("inexistant")).toThrow();
  });
});

/**
 * L'HABILLAGE DES TARIFS : ses liens et ses libellés ne portent aucun montant.
 * Tout prix vient de `offre.ts`, sans quoi deux sources de vérité divergent à
 * deux écrans d'intervalle.
 */
describe("la section tarifs ne peut pas diverger de l'offre", () => {
  test("le lien « sur mesure, sur devis » mène à une page qui existe", () => {
    const chemins = routesTarifs.map((r) => r.pathname);
    for (const p of prestations) {
      const lien = lienDevis(p.slug);
      expect(lien).toBe(`/services/${p.slug}#devis`);
      expect(chemins, `${lien} ne mène nulle part`).toContain(`/services/${p.slug}`);
    }
  });

  test("aucun montant en euros n'est écrit à la main dans tarifs.ts", () => {
    // MÊME GARDE QUE POUR LA FAQ, et pour la même raison : un montant juste le
    // jour où on l'écrit ne se déclare faux que le jour où le curseur bouge,
    // c'est-à-dire en production. La section affiche neuf prix ; aucun n'est une
    // chaîne de ce fichier.
    const source = readFileSync(
      fileURLToPath(new URL("./tarifs.ts", import.meta.url)),
      "utf8",
    );
    const montants = source.match(/\d[\d\u00A0\u202F ]*\u20AC/gu) ?? [];
    expect(
      montants,
      `un montant en euros est écrit à la main dans tarifs.ts : ${montants.join(", ")}`,
    ).toEqual([]);
  });
});

/**
 * L'ACCORDÉON NE PORTE QUE LES PRESTATIONS CHIFFRÉES, depuis le 2026-09-24.
 *
 * Le Diagnostic, l'Audit de code et le bloc « Et aussi » en sont sortis : sans
 * prix ni page, au milieu des prestations chiffrées, ils brouillaient ce
 * qu'Eliott vend. Une ligne qui n'est pas dans `offre.ts` n'y rentre pas par la
 * petite porte.
 */
describe("l'accordéon porte le logiciel seul", () => {
  test("une seule ligne, numérotée 01", () => {
    // Décision d'Eliott du 2026-10-30 : une seule offre, le logiciel métier.
    // Le site revenu le 2026-12-09 n'y entre pas : son prix reste sur sa page.
    expect(services.map((s) => s.title)).toEqual([prestation("logiciel").nom]);
    expect(services.map((s) => s.number)).toEqual(["01"]);
  });

  test("la ligne a deux paragraphes et une image", () => {
    for (const s of services) {
      expect(s.body.length, s.title).toBe(2);
      for (const paragraphe of s.body) expect(paragraphe.length, s.title).toBeGreaterThan(40);
      expect(s.image?.alt.length, s.title).toBeGreaterThan(10);
    }
    const images = services.map((s) => s.image?.src);
    expect(new Set(images).size).toBe(services.length);
  });

  test("chaque image citée existe sur le disque", () => {
    const racinePublic = fileURLToPath(new URL("../../public", import.meta.url));
    for (const s of services) {
      expect(() => readFileSync(join(racinePublic, s.image.src)), s.image.src).not.toThrow();
    }
  });

  test("le prix de l'accordéon est celui du premier exemple de logiciel, sans période", () => {
    expect(services[0].price).toBe(DEPART_LOGICIEL);
  });
});

/**
 * AUCUN PRIX D'ELIOTT ÉCRIT À LA MAIN : seul `prix.ts` porte ses fourchettes
 * (décision du 2026-12-26, qui remplace celle du 2026-11-01). La garde parcourt tout `src/content`, ts,
 * json et mdx, commentaires des ts retirés, et refuse phrase par phrase le retour
 * d'un prix d'Eliott : son ancien plancher et ses formes, le minimum et le taux
 * du suivi. Une phrase qui cite un repère d'agence reste permise : La Fabrique
 * du Net relève aussi une médiane de 6 000 € pour un site de PME. Une phrase qui
 * cite un barème public aussi : montant d'aide ou seuil de dépense de la Région,
 * d'AD Normandie ou de Bpifrance (article sur l'aide Impulsion Transition).
 *
 * `legal.ts` en sort : les CGV ne se réécrivent pas ici.
 */
describe("aucun prix d'Eliott écrit hors de prix.ts et d'offre.ts", () => {
  const racine = fileURLToPath(new URL("./", import.meta.url));
  const fichiers = readdirSync(racine, { recursive: true })
    .map(String)
    .filter((f) => /\.(ts|json|mdx)$/u.test(f) && f !== "legal.ts" && f !== "prix.ts");

  const PLANCHER = /(?<!\d)(?<!\d[\s\u00A0\u202F])6[\s\u00A0\u202F]?000(?:[\s\u00A0\u202F]?(?:€|euros))?(?!\d)/u;
  const SUIVI = /(?<![\d])125[\s\u00A0\u202F]?€|(?<![\d,])18[\s\u00A0\u202F]?%\s+du prix/u;
  const FORME = /(?:à partir de|dès|démarre à|commencent? à)[\s\u00A0\u202F]+\d[\d\s\u00A0\u202F]*(?:€|euros)|prix (?:plancher|de départ)/iu;
  const REPERE = /Fabrique du Net|\bagences?\b/iu;
  const SOURCE = /\bR[ée]gions?\b|AD Normandie|Impulsion|Bpifrance|\b[Aa]ides?\b|[Ss]ubventions?|[Bb]arèmes?|[Dd]écrets?|service-public/u;
  const prixEliott = (phrase) =>
    (PLANCHER.test(phrase) && !REPERE.test(phrase) && !SOURCE.test(phrase)) || SUIVI.test(phrase);

  const phrasesDe = (f) => {
    const brut = readFileSync(join(racine, f), "utf8");
    const texte = f.endsWith(".ts")
      ? brut.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[^:])\/\/[^\n]*/g, "$1 ")
      : brut;
    return texte.split(/(?<=[.!?])\s+|\n/u);
  };

  test("les fichiers de contenu sont bien lus, articles et métiers compris", () => {
    expect(fichiers.some((f) => f.endsWith(".mdx"))).toBe(true);
    expect(fichiers).toContain("metiers.json");
    expect(fichiers).toContain("offre.ts");
  });

  test("ni plancher, ni « à partir de », ni suivi chiffré", () => {
    const fautifs = [];
    for (const f of fichiers) {
      for (const phrase of phrasesDe(f)) {
        if (prixEliott(phrase) || FORME.test(phrase)) fautifs.push(`${f} : ${phrase.trim().slice(0, 120)}`);
      }
    }
    expect(fautifs).toEqual([]);
  });

  test("les garde-fous attrapent bien les formes qu'ils visent", () => {
    expect(PLANCHER.test("Un logiciel coûte 6\u00A0000\u00A0€ HT.")).toBe(true);
    expect(PLANCHER.test("le budget va de 16 000 €")).toBe(false);
    expect(SUIVI.test("avec un minimum de 125\u00A0€ par mois")).toBe(true);
    expect(SUIVI.test("18\u202F% du prix du projet")).toBe(true);
    expect(FORME.test("dès 6\u00A0000\u00A0€ HT")).toBe(true);
    expect(FORME.test("à partir de 3 500 €")).toBe(true);
    expect(prixEliott("La Région finance 50 % des dépenses, avec une aide plafonnée à 6\u00A0000\u00A0€.")).toBe(false);
    expect(prixEliott("Un logiciel coûte 6\u00A0000\u00A0€ HT.")).toBe(true);
    expect(prixEliott("Comptez 6 000 € pour votre logiciel, suivi à 125 € par mois.")).toBe(true);
  });

  test("le texte rendu ne porte que des montants connus", () => {
    const connus = new Set([
      ...famillesPrix.flatMap((f) => f.exemples.flatMap((e) => [e.bas, e.haut])),
      repereAgenceLogiciel.premierOutilMin,
      repereAgenceLogiciel.premierOutilMax,
    ].filter((m) => m !== undefined).map(euros));
    const rendu = JSON.stringify([faqItems, services, homeContent]);
    const montants = rendu.match(/\d[\d\u00A0\u202F]*€/gu) ?? [];
    expect(montants.length).toBeGreaterThan(0);
    for (const m of montants) expect([...connus], m).toContain(m);
  });
});

/**
 * QUI LIT LES MONTANTS D'`offre.ts` EST NOMMÉ ICI. Les formules au mois
 * (référencement, Google Ads, croissance) restent sur la page du site ; la
 * maintenance se dit aussi sous les prix par exemple (`prix.ts`, 2026-12-26).
 */
describe("les montants d'offre.ts ont des lecteurs connus", () => {
  const racine = fileURLToPath(new URL("../", import.meta.url));
  const AUTORISES = [
    join("content", "offre.ts"),
    join("content", "prix.ts"),
    join("content", "services.ts"),
    join("content", "page-creation-site.ts"),
    join("content", "service-pages.ts"),
    join("components", "pages", "services", "ServicePage.tsx"),
    join("components", "pages", "services", "PageTheme.tsx"),
    /* Ce que lisent les IA externes : elles doivent citer le même prix que la page. */
    join("app", "llms.txt", "route.ts"),
    join("content", "vue-agent.ts"),
  ];
  const USAGE = /\b(?:PLANCHER_SITE|accompagnementsSite|accompagnement\(|prixDEntree|aPartirDeHT|prixMensuel|BUDGET_GOOGLE_CONSEILLE|prixAffiche)\b|\.plancher\b/u;
  const fichiers = readdirSync(racine, { recursive: true })
    .map(String)
    .filter((f) => /\.(ts|tsx)$/u.test(f));

  test("seuls les modules nommés les lisent", () => {
    const lecteurs = fichiers.filter((f) => {
      const source = readFileSync(join(racine, f), "utf8")
        .replace(/\/\*[\s\S]*?\*\//g, " ")
        .replace(/(^|[^:])\/\/[^\n]*/g, "$1 ");
      return USAGE.test(source);
    });
    expect(lecteurs.length).toBeGreaterThan(0);
    for (const f of lecteurs) expect(AUTORISES, `${f} lit un prix du site`).toContain(f);
  });

  test("les formules au mois ne sortent pas de la page du site", () => {
    const rendu = JSON.stringify([faqItems, services, homeContent, prestation("logiciel")]);
    const montants = accompagnementsSite.map((a) => prixMensuel(a));
    for (const montant of montants) expect(rendu).not.toContain(montant);
  });
});

/** LES PRIX PAR EXEMPLE (2026-12-26) : cinq familles, des fourchettes qui se suivent. */
describe("les prix par exemple", () => {
  test("cinq familles, deux ou trois exemples, du moins cher au plus cher", () => {
    expect(famillesPrix.map((f) => f.id)).toEqual(["page", "site", "outil", "ia", "logiciel"]);
    for (const f of famillesPrix) {
      expect(f.exemples.length).toBeGreaterThanOrEqual(2);
      expect(f.exemples.length).toBeLessThanOrEqual(3);
      const bas = f.exemples.map((e) => e.bas);
      expect(bas).toEqual([...bas].sort((a, b) => a - b));
      for (const e of f.exemples) if (e.haut !== undefined) expect(e.haut).toBeGreaterThan(e.bas);
    }
  });

  test("les montants décidés par Eliott, et le site part de son plancher", () => {
    expect(famillesPrix.map((f) => f.exemples.map((e) => [e.bas, e.haut ?? null]))).toEqual([
      [[1500, 2500], [2500, 5000]],
      [[3000, 6000], [6000, 10000]],
      [[1500, 3000], [2500, 7000], [7000, 11000]],
      [[1500, 3500], [3500, 7500], [8000, 12000]],
      [[4000, 7000], [7000, 14000], [15000, null]],
    ]);
    expect(famillePrix("site").exemples[0].bas).toBe(PLANCHER_SITE);
    expect(() => famillePrix("inexistante")).toThrow();
  });

  test("une fourchette s'écrit avec ses insécables, sans borne haute elle dit « à partir de »", () => {
    expect(fourchetteHT({ bas: 3000, haut: 6000 })).toBe("3\u00A0000 à 6\u00A0000\u00A0€\u00A0HT");
    expect(fourchetteHT({ bas: 15000 })).toBe(aPartirDeHT(15000));
  });

  test("chaque lien mène à une page servie, et l'accueil porte l'ancre", () => {
    const chemins = contentRoutes.map((r) => r.pathname);
    for (const f of famillesPrix) {
      expect(chemins, f.detail.href).toContain(f.detail.href);
      expect(IDS_RENDEZ_VOUS).toContain(new URL(f.rendezVous, "https://exemple.fr").searchParams.get(PARAM_SUJET));
    }
    expect(sectionPrix.ancre).toBe("prix");
    expect(homeContent.sectionOrder).toContain("prix");
  });
});
