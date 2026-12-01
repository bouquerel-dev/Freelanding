/**
 * LES ARTICLES DU BLOG REPUBLIÉS SUR DEV.TO, AVEC UNE URL CANONIQUE VERS LE SITE.
 *
 *   bun scripts/devto.ts            publie sur dev.to chaque article en ligne qui n'y est pas encore
 *   bun scripts/devto.ts --essai    montre ce qui partirait, sans rien publier
 *   bun scripts/devto.ts --max 1    publie au plus un article
 *
 * But : des liens vers eliottbouquerel.fr depuis un domaine fort (le lien du
 * profil et ceux du corps des articles). `canonical_url` dit à Google que
 * l'original est sur le site : la copie ne lui fait pas concurrence.
 *
 * Le script ne garde aucun état. Il lit les articles déjà publiés sur le compte
 * (`GET /api/articles/me/all`, par leur `canonical_url`) et ne crée que ceux qui
 * manquent ; un article absent du site en ligne (date future, déploiement en
 * cours) attend le passage suivant. Le travail `.github/workflows/publier-article.yml`
 * le lance après chaque publication : un article validé au cockpit part donc
 * sur dev.to dans l'heure qui suit sa mise en ligne.
 *
 * dev.to limite la création d'articles (un toutes les cinq minutes sur un compte
 * neuf) : sur un refus 429, le script attend le délai demandé, dans un budget
 * d'attente par passage, puis s'arrête proprement ; le passage suivant reprend.
 *
 * Clé : `DEVTO_API_KEY`, sinon `secret get devto`.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { blogPosts } from "../src/content/blog";
import type { BlogPost } from "../src/lib/content/types";
import { enMarkdown, tagsDevto } from "./devto-markdown";

const RACINE = join(import.meta.dirname, "..");
const SITE = "https://eliottbouquerel.fr";
const API = "https://dev.to/api";
/** Attente totale permise par passage : au-delà, le passage suivant reprend plutôt que de tenir le runner. */
const ATTENTE_MAX_MS = Number(process.env.DEVTO_ATTENTE_MAX_MIN ?? 20) * 60_000;
let attenteTotale = 0;

function cle(): string {
  const env = process.env.DEVTO_API_KEY;
  if (env) return env;
  try {
    const valeur = execFileSync("secret", ["get", "devto"], { encoding: "utf8" }).trim();
    if (valeur) return valeur;
  } catch {
    // Pas de trousseau : le message ci-dessous dit quoi poser.
  }
  throw new Error("Clé dev.to introuvable (DEVTO_API_KEY ou secret devto)");
}

const urlArticle = (slug: string) => `${SITE}/blog/${slug}`;

async function dejaPubliees(entetes: Record<string, string>): Promise<Set<string>> {
  const urls = new Set<string>();
  for (let page = 1; ; page++) {
    const r = await fetch(`${API}/articles/me/all?per_page=1000&page=${page}`, { headers: entetes });
    if (!r.ok) throw new Error(`dev.to, liste des articles : HTTP ${r.status}`);
    const lus: unknown = await r.json();
    if (!Array.isArray(lus) || lus.length === 0) return urls;
    for (const a of lus) {
      if (typeof a === "object" && a !== null && "canonical_url" in a && typeof a.canonical_url === "string") {
        urls.add(a.canonical_url.replace(/\/$/, ""));
      }
    }
  }
}

async function enLigne(url: string): Promise<boolean> {
  try {
    const r = await fetch(url, { method: "HEAD", redirect: "manual" });
    return r.status === 200;
  } catch {
    return false;
  }
}

function charge(post: BlogPost) {
  const corps = readFileSync(join(RACINE, "src/content/articles", `${post.slug}.mdx`), "utf8");
  const image = post.seo?.ogImage?.src ?? post.cover.src;
  return {
    article: {
      title: post.title,
      body_markdown: enMarkdown(corps, SITE),
      published: true,
      canonical_url: urlArticle(post.slug),
      description: post.excerpt,
      main_image: new URL(image, SITE).href,
      tags: tagsDevto(post.tags?.length ? post.tags : [post.category]),
    },
  };
}

const attendre = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

async function publier(entetes: Record<string, string>, post: BlogPost): Promise<"publie" | "limite" | "refuse"> {
  const corps = JSON.stringify(charge(post));
  for (;;) {
    const r = await fetch(`${API}/articles`, { method: "POST", headers: entetes, body: corps });
    if (r.ok) {
      const cree: unknown = await r.json();
      const url = typeof cree === "object" && cree !== null && "url" in cree ? String(cree.url) : "?";
      console.log(`publié : ${post.slug} -> ${url}`);
      return "publie";
    }
    if (r.status === 429) {
      const delai = (Number(r.headers.get("retry-after")) || 60) * 1000 + 1000;
      if (attenteTotale + delai > ATTENTE_MAX_MS) return "limite";
      attenteTotale += delai;
      console.log(`limite dev.to : nouvel essai dans ${Math.round(delai / 1000)} s`);
      await attendre(delai);
      continue;
    }
    // Un article refusé ne bloque pas les suivants ; le passage finit en échec pour qu'on le voie.
    console.error(`dev.to refuse ${post.slug} : HTTP ${r.status} ${(await r.text()).slice(0, 300)}`);
    return "refuse";
  }
}

const essai = process.argv.includes("--essai");
const iMax = process.argv.indexOf("--max");
const max = iMax < 0 ? Number.POSITIVE_INFINITY : Number(process.argv[iMax + 1]);
if (!(max >= 1)) throw new Error("--max attend un entier positif");
const entetes = { "api-key": cle(), "content-type": "application/json", accept: "application/vnd.forem.api-v1+json" };
const presentes = await dejaPubliees(entetes);
// Les plus anciens d'abord : sur dev.to, l'ordre de publication suit celui du site.
const aPublier = blogPosts
  .filter((p) => p.listedInIndex && !presentes.has(urlArticle(p.slug)))
  .sort((a, b) => a.date.localeCompare(b.date));

let publies = 0;
for (const post of aPublier) {
  if (publies >= max) break;
  if (!(await enLigne(urlArticle(post.slug)))) {
    console.log(`pas encore en ligne : ${post.slug}`);
    continue;
  }
  if (essai) {
    const { article } = charge(post);
    console.log(`partirait : ${post.slug} [${article.tags.join(", ")}] ${article.body_markdown.length} caractères`);
    continue;
  }
  const issue = await publier(entetes, post);
  if (issue === "limite") {
    console.log("limite dev.to atteinte : le passage suivant reprend");
    break;
  }
  if (issue === "refuse") process.exitCode = 1;
  else publies++;
}
console.log(`${publies} article(s) publié(s), ${presentes.size} déjà sur dev.to`);
