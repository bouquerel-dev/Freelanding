/**
 * LE CORPS D'UN ARTICLE DU SITE EN MARKDOWN QUE DEV.TO SAIT AFFICHER.
 *
 * dev.to ne connaît pas les blocs de la palette du site (`<Steps>`, `<Stat>`…).
 * Le découpage est celui de l'aperçu du cockpit (`lib/blog/mdx-sur.ts`), qui ne
 * compile rien ; chaque bloc devient son équivalent en markdown, et chaque
 * chemin du site (`/services/…`, `/images/…`) devient une adresse complète :
 * ce sont ces liens qui pointent vers eliottbouquerel.fr.
 */
import type { Nodes, Root } from "mdast";
import { gfmToMarkdown } from "mdast-util-gfm";
import { toMarkdown } from "mdast-util-to-markdown";
import { decouper, type Bloc } from "../src/lib/blog/mdx-sur";
import { SUR_DEVIS } from "../src/content/offre";

/** Un chemin du site en adresse complète ; une adresse externe, une ancre ou un mailto restent tels quels. */
export function absolue(url: string, site: string): string {
  return url.startsWith("/") && !url.startsWith("//") ? new URL(url, site).href : url;
}

function absolutiser(noeud: Nodes, site: string): void {
  // Les corps sont coupés à 80 colonnes ; dev.to ferait de chaque retour un saut de ligne visible.
  if (noeud.type === "text") noeud.value = noeud.value.replace(/\s*\n\s*/g, " ");
  if (noeud.type === "link" || noeud.type === "image" || noeud.type === "definition") {
    noeud.url = absolue(noeud.url, site);
  }
  if ("children" in noeud) {
    noeud.children = noeud.children.map((enfant) =>
      // `<Prix … />` dans une phrase : le site affiche « sur devis », la copie aussi.
      enfant.type === "html" && enfant.value.trim().startsWith("<Prix") ? { type: "text", value: SUR_DEVIS } : enfant,
    ) as typeof noeud.children;
    for (const enfant of noeud.children) absolutiser(enfant, site);
  }
}

/** Les liens markdown écrits dans une chaîne (items de `<Steps>`), chemins du site rendus absolus. */
const liensEnLigne = (texte: string, site: string) =>
  texte.replace(/\]\((\/[^)\s]*)\)/g, (_, chemin: string) => `](${absolue(chemin, site)})`);

const citer = (texte: string) =>
  texte
    .trimEnd()
    .split("\n")
    .map((l) => (l ? `> ${l}` : ">"))
    .join("\n");

function bloc(b: Bloc, site: string): string {
  switch (b.type) {
    case "markdown": {
      const racine: Root = structuredClone(b.racine);
      absolutiser(racine, site);
      return toMarkdown(racine, { extensions: [gfmToMarkdown()], bullet: "-", emphasis: "*", rule: "-" }).trim();
    }
    case "Figure":
      return [`![${b.alt}](${absolue(b.src, site)})`, b.caption ? `*${b.caption}*` : ""].filter(Boolean).join("\n\n");
    case "Video":
      return `[![${b.caption ?? "Vidéo"}](${absolue(b.poster, site)})](${absolue(b.src, site)})`;
    case "Stat":
      return `> **${b.value}** ${b.label}`;
    case "Steps":
      return b.items.map((item, i) => `${i + 1}. ${liensEnLigne(item, site)}`).join("\n");
    case "Callout":
      return citer([b.title ? `**${b.title}**\n` : "", corps(b.enfants, site)].join("\n").trim());
    case "Quote":
      return citer([corps(b.enfants, site), b.author ? `\n*${b.author}*` : ""].join("\n"));
  }
}

const corps = (blocs: Bloc[], site: string) =>
  blocs
    .map((b) => bloc(b, site))
    .filter(Boolean)
    .join("\n\n");

export function enMarkdown(source: string, site: string): string {
  return `${corps(decouper(source), site)}\n`;
}

/**
 * Les tags de l'article au format de dev.to : quatre au plus, minuscules,
 * lettres et chiffres seulement (« site internet » devient « siteinternet »).
 */
export function tagsDevto(tags: readonly string[]): string[] {
  const propres = tags
    .map((t) =>
      t
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]/g, ""),
    )
    .filter((t) => t.length > 0 && t.length <= 30);
  return [...new Set(propres)].slice(0, 4);
}
