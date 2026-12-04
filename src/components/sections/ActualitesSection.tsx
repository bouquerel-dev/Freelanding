import { BoutonAppel } from "@/components/ui/BoutonAppel";
import { Ouverture } from "@/components/motion/Ouverture";
import { TitreDemi } from "@/components/sections/demi/TitreDemi";
import { RailArticles } from "@/components/sections/fin/RailArticles";
import type { ArticlesSection as ArticlesContenu, BlogPost } from "@/lib/content/types";

/**
 * « ACTUALITÉS ET NOUVEAUTÉS » DE L'ACCUEIL, sur fond noir (2026-12-04,
 * demande d'Eliott : un autre fond que le vert, une fin de page plus compacte).
 *
 * Le volt reste à « Votre projet n'attend personne », juste avant. Ici, une
 * rangée de quatre cartes à grande vignette sous un en-tête sur une ligne :
 * une seule hauteur de carte au lieu de quatre lignes empilées. Sur téléphone,
 * la rangée défile de côté (`RailArticles`). Le noir s'ouvre depuis le volt
 * (`Ouverture`).
 *
 * `/a-propos` garde la grille (`ArticlesSection`).
 */
export function ActualitesSection({
  posts,
  articles,
  autour,
}: {
  posts: BlogPost[];
  articles: ArticlesContenu;
  /** Couleur de la section précédente, d'où s'ouvre le fond. */
  autour: string;
}) {
  const lignes = articles.titleLines ?? [articles.eyebrow ?? ""];
  return (
    <section
      data-section="articles"
      className="relative flex w-full flex-col items-center overflow-hidden px-[20px] py-[64px] [font-family:var(--font-sans)] tablet:px-[24px] tablet:py-[80px] desktop:px-[30px] desktop:py-[88px]"
    >
      <Ouverture fond="bg-background" autour={autour} />
      <div className="relative z-[1] flex w-full max-w-[1440px] flex-col gap-[28px] tablet:gap-[44px]">
        <div className="flex flex-col gap-[24px] tablet:flex-row tablet:items-end tablet:justify-between">
          <div className="tablet:w-1/2">
            <TitreDemi lignes={lignes} encre="text-foreground" />
          </div>
          {articles.cta ? (
            <BoutonAppel href={articles.cta.href} label={articles.cta.label} taille="grand" icone="fleche" />
          ) : null}
        </div>
        <RailArticles posts={posts.slice(0, 4)} />
      </div>
    </section>
  );
}
