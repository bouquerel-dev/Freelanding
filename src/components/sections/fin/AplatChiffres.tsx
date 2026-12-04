import { Reveal } from "@/components/motion/Reveal";
import { Ouverture } from "@/components/motion/Ouverture";
import { TitreLarge } from "@/components/sections/demi/TitreDemi";
import { ChiffresSchema } from "@/components/sections/fin/ChiffresSchema";
import type { StatsSection } from "@/lib/content/types";

/**
 * « VOTRE PROJET N'ATTEND PERSONNE », L'APLAT VOLT DE LA FIN DE L'ACCUEIL
 * (2026-12-04). Le seul fond entièrement vert de la fin de page, demande
 * d'Eliott. Le titre court sur toute la largeur en deux lignes, puis la
 * phrase d'appui et les trois chiffres sur une rangée en fiches de schéma
 * (`ChiffresSchema`). Environ deux fois moins haut que la version en deux
 * moitiés, où le titre tenait sur quatre lignes.
 *
 * `StatsSection` reste le composant d'origine, sans autre appelant à ce jour.
 */
export function AplatChiffres({ numbers, autour }: { numbers: StatsSection; autour: string }) {
  return (
    <section
      data-section="numbers"
      className="relative flex w-full flex-col items-center overflow-hidden px-[20px] py-[56px] [font-family:var(--font-sans)] tablet:px-[24px] tablet:py-[80px] desktop:px-[30px] desktop:py-[72px]"
    >
      <Ouverture fond="bg-accent" autour={autour} />
      <div className="relative z-[1] flex w-full max-w-[1440px] flex-col gap-[28px] tablet:gap-[40px]">
        <TitreLarge
          lignes={numbers.titleLines ?? [numbers.title ?? ""]}
          encre="text-accent-ink"
          taille="text-[clamp(34px,calc((calc(100vw/var(--zoom-ecran,1))-40px)/11.2),64px)] tablet:text-[min(104px,calc((calc(100vw/var(--zoom-ecran,1))-48px)/11.2))] desktop:text-[min(124px,calc((calc(100vw/var(--zoom-ecran,1))-60px)/11.2))]"
        />
        {numbers.reperes ? (
          <ChiffresSchema
            stats={numbers.stats}
            reperes={numbers.reperes}
            intro={
              numbers.intro ? (
                <Reveal
                  as="p"
                  initialOpacity={0.001}
                  initialY={12}
                  duration={0.8}
                  delay={0.15}
                  className="m-0 max-w-[460px] text-[18px] font-medium leading-[1.3] tracking-[-0.02em] text-accent-ink [text-wrap:pretty] desktop:max-w-[300px] desktop:text-[20px]"
                >
                  {numbers.intro}
                </Reveal>
              ) : null
            }
          />
        ) : null}
      </div>
    </section>
  );
}
