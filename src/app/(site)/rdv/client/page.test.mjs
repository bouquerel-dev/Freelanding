import { afterEach, beforeEach, describe, expect, it } from "bun:test";

import { rendezVousContent } from "@/content/rendez-vous";
import RdvClient, { metadata } from "./page.tsx";

/**
 * LA PAGE `/rdv/client`, composant serveur asynchrone : l'appeler exécute son JSX.
 * On lit l'arbre obtenu (sans le rendre) pour savoir ce qu'il monte.
 */
const C = rendezVousContent;

/** Les éléments de l'arbre dont le type porte ce nom, sans boucler sur les cycles React. */
function elementsNommes(noeud, nom, vus = new WeakSet(), trouves = []) {
  if (noeud === null || typeof noeud !== "object" || vus.has(noeud)) return trouves;
  vus.add(noeud);
  if (typeof noeud.type === "function" && noeud.type.name === nom) trouves.push(noeud);
  const enfants = noeud.props?.children;
  for (const enfant of Array.isArray(enfants) ? enfants : [enfants]) elementsNommes(enfant, nom, vus, trouves);
  for (const [clef, valeur] of Object.entries(noeud.props ?? {})) {
    if (clef !== "children" && valeur && typeof valeur === "object") elementsNommes(valeur, nom, vus, trouves);
  }
  return trouves;
}

/** Tout le texte littéral de l'arbre. */
function texteDe(noeud, vus = new WeakSet()) {
  if (typeof noeud === "string") return noeud;
  if (noeud === null || typeof noeud !== "object" || vus.has(noeud)) return "";
  vus.add(noeud);
  const enfants = noeud.props?.children;
  return (Array.isArray(enfants) ? enfants : [enfants]).map((e) => texteDe(e, vus)).join(" ");
}

const sansLien = { searchParams: Promise.resolve({}) };
const avecLien = (c) => ({ searchParams: Promise.resolve({ c }) });
const JETON = "J".repeat(59);
const fetchOriginal = globalThis.fetch;

describe("page /rdv/client", () => {
  let jetonAvant;
  beforeEach(() => {
    jetonAvant = process.env.RDV_TOKEN;
  });
  afterEach(() => {
    if (jetonAvant === undefined) delete process.env.RDV_TOKEN;
    else process.env.RDV_TOKEN = jetonAvant;
    globalThis.fetch = fetchOriginal;
  });

  it("lien personnel : salue le client et passe au formulaire son nom, jamais son adresse ni son numéro", async () => {
    process.env.RDV_TOKEN = "jeton-de-test";
    const appels = [];
    globalThis.fetch = async (url) => {
      appels.push(String(url));
      return new Response(
        JSON.stringify({ nom: "Paule Lien", email: "paule@lien-rdv.fr", telephone: "06 12 34 56 78", entreprise: "Cliente du lien" }),
        { status: 200 },
      );
    };
    const arbre = await RdvClient(avecLien(JETON));
    expect(appels.some((u) => u.endsWith(`/api/rdv/client/${JETON}`))).toBe(true);
    const [formulaire] = elementsNommes(arbre, "ReservationAvecSujet");
    expect(formulaire.props.jetonClient).toBe(JETON);
    expect(formulaire.props.clientConnu).toEqual({ nom: "Paule Lien", entreprise: "Cliente du lien", emailMasque: "p•••@lien-rdv.fr" });
    expect(JSON.stringify(formulaire.props)).not.toContain("06 12 34 56 78");
    expect(JSON.stringify(formulaire.props)).not.toContain("paule@");
    expect(texteDe(arbre)).toContain(C.client.chapeauConnu("Paule"));
  });

  it("cockpit muet : formulaire ordinaire, mais le jeton reste pour rattacher la réservation", async () => {
    process.env.RDV_TOKEN = "jeton-de-test";
    globalThis.fetch = async () => {
      throw new TypeError("réseau");
    };
    const arbre = await RdvClient(avecLien(JETON));
    const [formulaire] = elementsNommes(arbre, "ReservationAvecSujet");
    expect(formulaire.props.clientConnu).toBeUndefined();
    expect(formulaire.props.jetonClient).toBe(JETON);
  });

  it("lien refusé ou mal formé : le formulaire ordinaire, sans jeton ni erreur", async () => {
    process.env.RDV_TOKEN = "jeton-de-test";
    globalThis.fetch = async () => new Response(JSON.stringify({ erreur: "introuvable" }), { status: 404 });
    for (const c of [JETON, "court", ["a", "b"]]) {
      const arbre = await RdvClient(avecLien(c));
      const [formulaire] = elementsNommes(arbre, "ReservationAvecSujet");
      expect(formulaire.props.clientConnu).toBeUndefined();
      expect(formulaire.props.jetonClient).toBeUndefined();
      expect(texteDe(arbre)).toContain(C.client.chapeau);
    }
  });

  it("monte le formulaire quand le cockpit est configuré, et le pied de page sans formulaire", async () => {
    process.env.RDV_TOKEN = "jeton-de-test";
    const arbre = await RdvClient(sansLien);
    const formulaires = elementsNommes(arbre, "ReservationAvecSujet");
    expect(formulaires).toHaveLength(1);
    expect(Boolean(formulaires[0].props.client)).toBe(true);
    expect(formulaires[0].props.types.length).toBeGreaterThan(0);
    expect(elementsNommes(arbre, "Footer")[0].props.sansFormulaire).toBe(true);
  });

  it("dit que la réservation est indisponible quand le cockpit n'est pas configuré", async () => {
    delete process.env.RDV_TOKEN;
    const arbre = await RdvClient(sansLien);
    expect(elementsNommes(arbre, "ReservationAvecSujet")).toHaveLength(0);
    expect(texteDe(arbre)).toContain(C.creneaux.indisponible);
  });

  it("a un titre propre", () => {
    expect(JSON.stringify(metadata.title)).toContain("Eliott Bouquerel");
    expect(metadata.description.length).toBeGreaterThan(20);
  });
});
