import { describe, expect, it } from "bun:test";
import { clientAffiche, completerIdentite, estJetonClient, lireClientConnu, masquerEmail, prenom } from "./client-connu.ts";

const CLIENT = { nom: "Paule Lien", email: "paule@lien-rdv.fr", telephone: "06 12 34 56 78", entreprise: "Cliente du lien" };

describe("client du lien personnel", () => {
  it("ne reconnaît que le format du jeton du cockpit", () => {
    expect(estJetonClient("a".repeat(59))).toBe(true);
    expect(estJetonClient("a".repeat(58))).toBe(false);
    expect(estJetonClient("a".repeat(58) + "/")).toBe(false);
    expect(estJetonClient(undefined)).toBe(false);
  });

  it("relit la réponse du cockpit et refuse ce qui ne tient pas", () => {
    expect(lireClientConnu(CLIENT)).toEqual(CLIENT);
    expect(lireClientConnu({ ...CLIENT, email: null, telephone: "" })).toEqual({ ...CLIENT, email: null, telephone: null });
    expect(lireClientConnu({ nom: "", entreprise: "X" })).toBeUndefined();
    expect(lireClientConnu("texte")).toBeUndefined();
  });

  it("le navigateur ne reçoit ni l’adresse ni le numéro", () => {
    expect(clientAffiche(CLIENT)).toEqual({ nom: "Paule Lien", entreprise: "Cliente du lien", emailMasque: "p•••@lien-rdv.fr" });
    expect(clientAffiche({ ...CLIENT, email: null })).toBeUndefined();
    expect(masquerEmail("pas-une-adresse")).toBe("•••");
    expect(prenom("  Paule   Lien ")).toBe("Paule");
    expect(prenom("   ")).toBe("   ");
  });

  it("ne complète que le client du lien (ni nom ni adresse tapés), jamais un tiers", () => {
    // « Ce n'est pas vous ? » : un autre a tapé son nom et son adresse, téléphone vide.
    expect(completerIdentite({ nom: "Marc", email: "marc@gmail.com", telephone: "" }, CLIENT)).toEqual({ nom: "Marc", email: "marc@gmail.com", telephone: "" });
    expect(completerIdentite({ nom: "", email: "marc@gmail.com" }, CLIENT)).toEqual({ nom: "", email: "marc@gmail.com" });
    expect(completerIdentite({ nom: "Marc", email: "" }, CLIENT)).toEqual({ nom: "Marc", email: "" });
    expect(completerIdentite({ nom: "", email: "" }, { ...CLIENT, email: null })).toEqual({ nom: "Paule Lien", email: "", telephone: "06 12 34 56 78" });
  });

  it("complète les champs vides, garde ce qui a été tapé, écarte un numéro invalide", () => {
    expect(completerIdentite({ nom: "", email: " ", telephone: "", type: "x" }, CLIENT)).toEqual({
      nom: "Paule Lien",
      email: "paule@lien-rdv.fr",
      telephone: "06 12 34 56 78",
      type: "x",
    });
    expect(completerIdentite({ nom: "", email: "", telephone: "07 00 00 00 00" }, CLIENT)).toEqual({
      nom: "Paule Lien",
      email: "paule@lien-rdv.fr",
      telephone: "07 00 00 00 00",
    });
    expect(completerIdentite({ nom: "", email: "" }, { ...CLIENT, telephone: "n/a" })).toEqual({ nom: "Paule Lien", email: "paule@lien-rdv.fr" });
    expect(completerIdentite(null, CLIENT)).toBeNull();
    expect(completerIdentite({ nom: "", email: "" }, { ...CLIENT, telephone: null })).toEqual({ nom: "Paule Lien", email: "paule@lien-rdv.fr" });
  });
});
