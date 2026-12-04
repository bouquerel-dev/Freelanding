"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ImageProgressive } from "@/components/ui/ImageProgressive";
import { Icon } from "@/components/ui";
import { formatShortDate } from "@/components/format-date";
import type { BlogPost } from "@/lib/content/types";

/**
 * LES QUATRE DERNIERS ARTICLES EN RANGÉE (accueil, 2026-12-04).
 *
 * Ordinateur et tablette : quatre (ou deux) colonnes. Téléphone : une rangée
 * qui défile de côté, accrochée carte par carte, au lieu de quatre blocs
 * empilés. Survol : la carte monte de 2 px, la vignette grossit de 3 % dans
 * son cadre. GSAP : la vignette glisse légèrement dans son cadre au
 * défilement (jamais le texte). Mouvement réduit : rien ne bouge.
 */

gsap.registerPlugin(ScrollTrigger);

export function RailArticles({ posts }: { posts: BlogPost[] }) {
  const ref = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      el.querySelectorAll<HTMLElement>("[data-glisse]").forEach((image) => {
        gsap.fromTo(
          image,
          { yPercent: -6 },
          { yPercent: 6, ease: "none", scrollTrigger: { trigger: image, start: "top bottom", end: "bottom top", scrub: true } },
        );
      });
    });
    return () => mm.revert();
  }, []);

  return (
    <ol
      ref={ref}
      className="-mx-[20px] my-0 flex list-none snap-x snap-mandatory scroll-px-[20px] gap-[12px] overflow-x-auto px-[20px] pb-[4px] [scrollbar-width:none] tablet:mx-0 tablet:grid tablet:grid-cols-2 tablet:gap-[20px] tablet:overflow-visible tablet:px-0 desktop:grid-cols-4"
    >
      {posts.map((post, i) => (
        <li key={post.slug} className="w-[78%] shrink-0 snap-start tablet:w-auto">
          <Link
            href={`/blog/${post.slug}`}
            className="group flex h-full flex-col gap-[14px] rounded-card no-underline transition-transform duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] hover:-translate-y-[2px] motion-reduce:transition-none"
          >
            <span className="relative block aspect-[4/3] w-full tablet:aspect-[16/9] desktop:aspect-[16/11] overflow-hidden rounded-card border border-foreground/10 bg-surface-2">
              <span data-glisse className="absolute inset-x-0 -inset-y-[8%] block">
                <ImageProgressive
                  src={post.cover.src}
                  alt=""
                  width={640}
                  height={480}
                  className="block h-full w-full object-cover object-center transition-transform duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:scale-[1.03] motion-reduce:transition-none"
                />
              </span>
            </span>
            <span className="flex items-center justify-between [font-family:var(--font-mono)] text-[11px] font-medium uppercase tracking-[0.04em] text-foreground-60">
              <span className="flex items-center gap-[10px]">
                <span className="text-accent">{String(i + 1).padStart(2, "0")}</span>
                <time dateTime={post.date}>{formatShortDate(post.date)}</time>
              </span>
              <Icon
                name="arrow-up-right"
                size={16}
                className="text-foreground transition-transform duration-200 ease-out group-hover:-translate-y-[2px] group-hover:translate-x-[2px] motion-reduce:transition-none"
              />
            </span>
            <span className="text-[18px] font-semibold leading-[1.15] tracking-[-0.02em] text-foreground [text-wrap:balance] transition-colors duration-200 group-hover:text-accent desktop:text-[20px]">
              {post.title}
            </span>
          </Link>
        </li>
      ))}
    </ol>
  );
}
