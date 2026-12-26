import { describe, expect, it } from "bun:test";

import { lignesPrix } from "@/content/prix";
import { vueAgentContent } from "@/content/vue-agent";
import {
  consignesDuPrompt,
  construireProfil,
  construirePrompt,
  profilEnMarkdown,
} from "@/lib/profil/profil";
import { GET } from "./route";

/**
 * `/agent/prompt.txt` est ce que va chercher le raccourci du héros de
 * l'accueil (`DemanderAssistant`) : il doit rendre, octet pour octet, le
 * prompt que copie le bouton de la page `/agent`.
 */
describe("GET /agent/prompt.txt", () => {
  it("sert le prompt en texte brut UTF-8, mis en cache une heure", async () => {
    const reponse = await GET();
    expect(reponse.status).toBe(200);
    expect(reponse.headers.get("content-type")).toBe("text/plain; charset=utf-8");
    expect(reponse.headers.get("cache-control")).toBe("public, max-age=3600");
  });

  it("rend le même prompt que le bouton de la page", async () => {
    const corps = await (await GET()).text();
    expect(corps).toBe(construirePrompt(await construireProfil()));
  });

  it("encadre le profil complet, après les consignes", async () => {
    const corps = await (await GET()).text();
    const { debutProfil, finProfil } = vueAgentContent.prompt;
    const debut = corps.indexOf(`--- ${debutProfil} ---`);
    const fin = corps.indexOf(`--- ${finProfil} ---`);

    expect(corps.startsWith(consignesDuPrompt())).toBe(true);
    expect(debut).toBeGreaterThan(0);
    expect(fin).toBeGreaterThan(debut);
    expect(corps.slice(debut, fin)).toContain(profilEnMarkdown(await construireProfil()).trimEnd());
    expect(corps.endsWith(`--- ${finProfil} ---`)).toBe(true);
  });

  it("ne dit plus qu'aucun prix n'est publié : le site a son prix de départ", () => {
    const consignes = JSON.stringify(vueAgentContent);
    expect(consignes).not.toContain("ne publie aucun prix");
    expect(consignes).toContain("La création de site internet démarre à partir de 3");
    expect(consignes).toContain("Il donne des prix par exemple");
  });

  it("le prompt servi donne au site le même prix que sa page, et les fourchettes par exemple", async () => {
    const corps = await (await GET()).text();
    expect(corps).not.toContain("Le suivi et la maintenance se chiffrent aussi au devis");
    expect(corps).toContain("Création de site internet\u00a0: à partir de 3\u00a0000\u00a0€");
    expect(corps).toContain("Voici mes prix par exemple");
    for (const ligne of lignesPrix()) expect(corps).toContain(ligne);
  });
});
