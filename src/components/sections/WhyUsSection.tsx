import Link from "next/link";
import { BoutonAppel } from "@/components/ui/BoutonAppel";
import { Icon } from "@/components/ui";
import { Reveal } from "@/components/motion/Reveal";
import { CompteurDefilement } from "@/components/motion/CompteurDefilement";
import { Ouverture } from "@/components/motion/Ouverture";
import { EtiquetteDemi, TitreLarge } from "@/components/sections/demi/TitreDemi";
import { SemaineLiberee } from "@/components/sections/fin/SemaineLiberee";
import type { HomeContent, Link as LinkData, Stat } from "@/lib/content/types";

/**
 * « L'IA FAIT LE SALE BOULOT », EN SCHÉMA SUR FOND NOIR (2026-12-04, demande
 * d'Eliott : une fin de page moins linéaire, plus schématique, aux fonds variés).
 *
 * Avant : la même mise en page que les trois sections suivantes, titre épinglé
 * à gauche et liste à droite, sur papier. Ici, le titre court sur deux tiers de
 * la largeur avec la conviction en regard, puis, sur une trame de plan, une
 * semaine de bureau où le sale boulot fond au défilement (`SemaineLiberee`),
 * différente du schéma « De la demande au résultat » du haut de page. Les
 * trois arguments suivent en colonnes. Le chiffre de propriété et le
 * rendez-vous ferment la section sur une seule ligne.
 *
 * Le noir s'ouvre depuis le gris des réalisations (`Ouverture`).
 */

function parseStat(stat: Stat): { target: number; decimals: number } {
  const suffix = stat.suffix ?? "";
  const base = suffix && stat.value.endsWith(suffix) ? stat.value.slice(0, -suffix.length) : stat.value;
  const target = Number.parseFloat(base) || 0;
  const dot = base.indexOf(".");
  const decimals = stat.format === "decimal" ? (dot >= 0 ? base.length - dot - 1 : 1) : 0;
  return { target, decimals };
}

/** Un lien qui n'est pas le rendez-vous : texte et flèche, nouvel onglet s'il sort du site. */
function LienSecondaire({ cta }: { cta: LinkData }) {
  const cls =
    "inline-flex w-fit items-center gap-[6px] text-[14px] font-medium leading-[1.2] tracking-[-0.01em] text-foreground no-underline transition-colors duration-200 hover:text-accent motion-reduce:transition-none";
  const contenu = (
    <>
      {cta.label}
      <Icon name="arrow-up-right" size={15} className="shrink-0" />
    </>
  );
  return cta.external ? (
    <a href={cta.href} target="_blank" rel="noopener noreferrer" className={cls}>
      {contenu}
    </a>
  ) : (
    <Link href={cta.href} className={cls}>
      {contenu}
    </Link>
  );
}

export function WhyUsSection({ whyUs }: { whyUs: HomeContent["whyUs"] }) {
  const [preuve] = whyUs.stats;
  const cta = whyUs.ctas?.[0];
  const chiffre = preuve ? parseStat(preuve) : null;
  return (
    <section
      data-section="whyus"
      className="relative flex w-full flex-col items-center overflow-hidden px-[20px] py-[56px] [font-family:var(--font-sans)] tablet:px-[24px] tablet:py-[80px] desktop:px-[30px] desktop:py-[80px]"
    >
      <Ouverture fond="bg-background" autour="bg-muted" />
      {/* Trame de plan : un carroyage de 48 px qui s'efface vers les bords. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-0 opacity-100 [background-image:linear-gradient(rgba(255,255,255,0.045)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.045)_1px,transparent_1px)] [background-position:center_top] [background-size:48px_48px] [mask-image:radial-gradient(ellipse_80%_70%_at_50%_55%,black_30%,transparent_100%)]"
      />
      <div className="relative z-[1] flex w-full max-w-[1440px] flex-col gap-[40px] tablet:gap-[48px]">
        <div className="grid grid-cols-1 items-end gap-[24px] tablet:grid-cols-12 tablet:gap-[30px]">
          <div className="flex flex-col gap-[20px] tablet:col-span-8 tablet:gap-[28px]">
            {whyUs.eyebrow ? <EtiquetteDemi texte={whyUs.eyebrow} encre="text-foreground" /> : null}
            <TitreLarge
              lignes={whyUs.titleLines ?? [whyUs.title ?? ""]}
              encre="text-foreground"
              taille="text-[clamp(38px,calc((calc(100vw/var(--zoom-ecran,1))-40px)/9.4),64px)] tablet:text-[min(88px,calc((calc(66vw/var(--zoom-ecran,1))-60px)/8.4))] desktop:text-[min(120px,calc((calc(66vw/var(--zoom-ecran,1))-80px)/8.4))]"
            />
          </div>
          {whyUs.intro ? (
            <Reveal
              as="p"
              className="m-0 max-w-[420px] text-[18px] font-medium leading-[1.3] tracking-[-0.02em] text-foreground-60 [text-wrap:pretty] tablet:col-span-4 tablet:pb-[6px] desktop:text-[20px]"
              initialOpacity={0.001}
              initialY={16}
              duration={0.8}
            >
              {whyUs.intro}
            </Reveal>
          ) : null}
        </div>

        {whyUs.semaine ? <SemaineLiberee semaine={whyUs.semaine} /> : null}

        <ol className="m-0 grid list-none grid-cols-1 gap-x-[48px] p-0 tablet:grid-cols-3 desktop:gap-x-[80px]">
          {whyUs.points.map((point, i) => (
            <li key={point.titre} className="flex gap-[14px] border-t border-foreground/12 py-[14px] tablet:flex-col tablet:gap-[10px] tablet:py-[20px]">
              <span aria-hidden className="w-[22px] shrink-0 pt-[4px] [font-family:var(--font-mono)] text-[11px] font-medium text-accent tablet:pt-0">{String(i + 1).padStart(2, "0")}</span>
              <span className="flex flex-col gap-[6px]">
                <span className="text-[18px] font-semibold leading-[1.15] tracking-[-0.02em] text-foreground desktop:text-[20px]">
                  {point.titre}
                </span>
                <span className="max-w-[380px] text-[15px] font-medium leading-[1.4] tracking-[-0.01em] text-foreground-60">
                  {point.texte}
                </span>
              </span>
            </li>
          ))}
        </ol>

        {preuve && chiffre ? (
          <div className="flex flex-col gap-[24px] rounded-card border border-foreground/10 bg-surface-1/80 p-[20px] tablet:flex-row tablet:items-center tablet:justify-between tablet:p-[24px] desktop:px-[32px]">
            <div className="flex items-center gap-[18px]">
              <p className="m-0 flex items-baseline text-[52px] font-semibold leading-[0.85] tracking-[-0.06em] text-accent tablet:text-[64px]">
                <span>{preuve.prefix ?? ""}</span>
                <CompteurDefilement cible={chiffre.target} decimales={chiffre.decimals} libelle={chiffre.target.toFixed(chiffre.decimals)} />
                <span>{preuve.suffix ?? ""}</span>
              </p>
              <p className="m-0 max-w-[260px] text-[15px] font-medium leading-[1.3] tracking-[-0.01em] text-foreground [text-wrap:balance]">
                {preuve.label}
              </p>
            </div>
            {cta?.href.startsWith("/rdv") ? (
              <BoutonAppel href={cta.href} label={cta.label} taille="grand" />
            ) : cta ? (
              <LienSecondaire cta={cta} />
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}
