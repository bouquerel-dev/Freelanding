import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { enMarkdown, tagsDevto } from "./devto-markdown.ts";

const SITE = "https://eliottbouquerel.fr";

describe("enMarkdown", () => {
  it("rend absolus les liens et images du site, laisse les autres", () => {
    const md = enMarkdown(
      "Voir [l'offre](/services/logiciel-metier) et [Eurostat](https://ec.europa.eu/x).\n\n![Plan](/images/a.jpg)\n",
      SITE,
    );
    expect(md).toContain("](https://eliottbouquerel.fr/services/logiciel-metier)");
    expect(md).toContain("](https://ec.europa.eu/x)");
    expect(md).toContain("![Plan](https://eliottbouquerel.fr/images/a.jpg)");
  });

  it("recolle les lignes coupées d'un paragraphe", () => {
    expect(enMarkdown("Une phrase\ncoupée en deux.\n\nUn autre paragraphe.\n", SITE)).toBe(
      "Une phrase coupée en deux.\n\nUn autre paragraphe.\n",
    );
  });

  it("traduit les blocs de la palette en markdown", () => {
    const md = enMarkdown(
      [
        '<Stat value="29 %" label="des PME" />',
        "",
        '<Steps items={["Notez [ici](/rdv).", "Chiffrez."]} />',
        "",
        '<Figure src="/images/blog/corps/x.jpg" alt="Un schéma" caption="Le flux" />',
        "",
        '<Callout title="À retenir">',
        "Un **point**.",
        "</Callout>",
        "",
      ].join("\n"),
      SITE,
    );
    expect(md).toContain("> **29 %** des PME");
    expect(md).toContain("1. Notez [ici](https://eliottbouquerel.fr/rdv).\n2. Chiffrez.");
    expect(md).toContain("![Un schéma](https://eliottbouquerel.fr/images/blog/corps/x.jpg)\n\n*Le flux*");
    expect(md).toContain("> **À retenir**");
    expect(md).toContain("> Un **point**.");
    expect(md).not.toMatch(/<(Stat|Steps|Figure|Callout)/);
  });

  it("ne laisse aucune balise de la palette dans les articles publiés", () => {
    const dossier = join(import.meta.dirname, "../src/content/articles");
    for (const f of readdirSync(dossier).filter((n) => n.endsWith(".mdx"))) {
      const md = enMarkdown(readFileSync(join(dossier, f), "utf8"), SITE);
      expect(md, f).not.toMatch(/^<(Figure|Video|Callout|Stat|Steps|Quote|Prix)\b/m);
      expect(md, f).not.toMatch(/\]\(\/[^/]/);
    }
  });
});

describe("tagsDevto", () => {
  it("garde quatre tags au format de dev.to", () => {
    expect(tagsDevto(["étude", "Normandie", "site internet", "Google Maps", "x"])).toEqual([
      "etude",
      "normandie",
      "siteinternet",
      "googlemaps",
    ]);
  });
  it("écarte les doublons et les tags trop longs", () => {
    expect(tagsDevto(["CRM", "crm", "a".repeat(31)])).toEqual(["crm"]);
  });
});
