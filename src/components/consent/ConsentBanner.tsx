"use client";

// Préchargement AU SURVOL : le bandeau est visible dès l'arrivée, un `Link`
// classique téléchargeait la politique de confidentialité pendant le chargement.
import { HoverPrefetchLink as Link } from "@/components/ui/HoverPrefetchLink";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { Transition } from "motion/react";

import {
  CONSENT_DECIDED_ATTRIBUTE,
  type ConsentChoices,
} from "@/lib/analytics/consent";
import { useConsent } from "./ConsentProvider";
import { ConsentSwitch } from "./ConsentSwitch";
import { useMasqueParAction } from "./useMasqueParAction";
import { consentCopy } from "@/content/consent";

/**
 * BANNIÈRE DE CONSENTEMENT.
 *
 * CE QU'ELLE RESPECTE, POINT PAR POINT (recommandation CNIL du 17 septembre
 * 2020 sur les modalités pratiques de recueil du consentement) :
 *
 *  1. REFUSER EST AUSSI SIMPLE QU'ACCEPTER : un clic chacun, au PREMIER
 *     écran. Depuis le 2026-12-09 (demande d'Eliott, un bandeau réduit au
 *     minimum), « Accepter » est un bouton et le refus un lien texte,
 *     « Continuer sans accepter », la formule que la CNIL admet elle-même. Le
 *     lien est en blanc plein et souligné (contraste 20,6:1, 12 px), jamais
 *     grisé ; il précède « Accepter » dans l'ordre de lecture comme dans
 *     l'ordre de tabulation.
 *  2. AUCUN TRACEUR AVANT LE CHOIX. La bannière ne déclenche rien elle-même ;
 *     c'est `AnalyticsRuntime` qui observe l'état et ne charge le SDK qu'après
 *     acceptation. Vérifié dans l'onglet réseau, pas seulement dans le code.
 *  3. GRANULARITÉ. Trois finalités distinctes, dont une seule est imposée parce
 *     qu'elle est exemptée (l'enregistrement du choix lui-même). Aucune case
 *     n'est pré-cochée : l'état de départ du panneau est le refus.
 *  4. RÉVERSIBILITÉ. Un lien permanent en pied de page rouvre ce panneau
 *     (`ConsentPreferencesLink`, dans la rangée légale du pied de page) mène à
 *     la page `/cookies`, où l'on accepte, refuse ou retire son choix.
 *  5. PAS DE BLOCAGE. Encart en bas d'écran, pas de voile, pas de modale
 *     plein écran : la page reste lisible et navigable pendant la décision.
 *     Il ne couvre jamais le bouton d'action du haut de page : tant qu'un lien
 *     de réservation ou d'appel du premier écran passerait dessous, il attend
 *     hors de l'écran (`useMasqueParAction`).
 *     Le seul moment où le focus est piégé est le panneau « Personnaliser »,
 *     qui est alors un vrai dialogue et l'annonce (`aria-modal`).
 *
 * CE QU'ELLE NE FAIT PAS, DÉLIBÉRÉMENT : pas de croix de fermeture tant
 * qu'aucun choix n'existe (fermer sans choisir serait un consentement
 * implicite), pas de « en continuant votre navigation… », pas de compte à
 * rebours, pas de réouverture après un refus.
 */

const EASE = [0.68, 0, 0, 1] as const;

function CategoryRow({
  title,
  body,
  checked,
  locked = false,
  disabled = false,
  onChange,
}: {
  title: string;
  body: string;
  checked: boolean;
  locked?: boolean;
  disabled?: boolean;
  onChange?: (next: boolean) => void;
}) {
  const labelId = useId();
  const bodyId = useId();

  return (
    <li className="flex items-start justify-between gap-[16px] border-t border-white/10 pt-[12px] first:border-t-0 first:pt-0">
      <div className="flex flex-col gap-[4px]">
        <p
          id={labelId}
          className="text-[12px] font-semibold uppercase leading-[1.2] tracking-[-0.01em] text-foreground"
        >
          {title}
        </p>
        <p
          id={bodyId}
          className="max-w-[300px] text-[12px] font-medium leading-[1.35] tracking-[-0.01em] text-white/70"
        >
          {body}
        </p>
      </div>
      {locked ? (
        <span
          className="mt-[2px] flex-none whitespace-pre text-[12px] font-medium uppercase leading-[1.2] tracking-[-0.01em] text-white/70"
          aria-describedby={bodyId}
        >
          {consentCopy.alwaysOn}
        </span>
      ) : (
        <ConsentSwitch
          checked={checked}
          disabled={disabled}
          onChange={(next) => onChange?.(next)}
          labelId={labelId}
          describedById={bodyId}
        />
      )}
    </li>
  );
}

/**
 * PANNEAU « PERSONNALISER ».
 *
 * Il porte son propre brouillon et n'est monté QUE lorsqu'il est ouvert. Ce
 * n'est pas un détail d'organisation : l'état du brouillon doit repartir des
 * choix en vigueur à CHAQUE ouverture, et le faire depuis un effet de
 * synchronisation du parent était à la fois un rendu en cascade et une source
 * d'états incohérents. Ici, le montage EST la réinitialisation.
 *
 * Aucune case n'est pré-cochée : sans choix antérieur, `initial` vaut le refus
 * des deux finalités facultatives.
 */
function PreferencesPanel({
  initial,
  onSave,
  reduceMotion,
  transition,
  buttonClassName,
}: {
  initial: ConsentChoices;
  onSave: (choices: ConsentChoices) => void;
  reduceMotion: boolean;
  transition: Transition;
  buttonClassName: string;
}) {
  const [draft, setDraft] = useState<ConsentChoices>(initial);

  return (
    <motion.div
      initial={reduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      exit={reduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
      transition={transition}
      className="overflow-hidden"
    >
      <div className="flex flex-col gap-[16px]">
        <ul className="flex flex-col gap-[12px] border-t border-white/10 pt-[16px]">
          <CategoryRow
            title={consentCopy.categories.necessary.title}
            body={consentCopy.categories.necessary.body}
            checked
            locked
          />
          <CategoryRow
            title={consentCopy.categories.analytics.title}
            body={consentCopy.categories.analytics.body}
            checked={draft.analytics}
            onChange={(next) =>
              setDraft(
                next
                  ? { ...draft, analytics: true }
                  : /* Couper la mesure coupe le rejeu : il passe par le même
                       SDK. L'interface dit donc la vérité de ce que fait
                       `consentAllows`. */
                    { analytics: false, replay: false },
              )
            }
          />
          <CategoryRow
            title={consentCopy.categories.replay.title}
            body={consentCopy.categories.replay.body}
            checked={draft.replay}
            disabled={!draft.analytics}
            onChange={(next) => setDraft({ ...draft, replay: next })}
          />
        </ul>

        <button
          type="button"
          onClick={() => onSave(draft)}
          className={`${buttonClassName} border border-white/25 bg-transparent text-foreground`}
        >
          {consentCopy.savePreferences}
        </button>
      </div>
    </motion.div>
  );
}

/** Éléments réellement atteignables au clavier (même filtre que FloatingNav). */
function focusablesIn(root: HTMLElement | null): HTMLElement[] {
  if (!root) return [];
  return Array.from(
    root.querySelectorAll<HTMLElement>(
      "a[href], button, input, select, textarea, [tabindex]",
    ),
  ).filter((node) => node.tabIndex >= 0 && !node.hasAttribute("disabled"));
}

export function ConsentBanner() {
  const {
    ready,
    configured,
    record,
    choices,
    panelOpen,
    openPanel,
    closePanel,
    acceptAll,
    rejectAll,
    save,
    revoke,
  } = useConsent();

  const reduceMotion = useReducedMotion();
  const cardRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  /* PEINTE AVEC LE PREMIER ÉCRAN. Tant que le stockage n'est pas lu (rendu
     serveur, hydratation), la bannière est rendue « en attente » : présente
     dans le HTML, entrée par une animation CSS, et masquée avant la première
     peinture par `CONSENT_BOOT_SCRIPT` chez qui a déjà choisi. Montée seulement
     après l'hydratation, elle arrivait seule et tard, et devenait l'élément
     mesuré par le LCP (3,9 s sur /contact mobile). */
  const hasDecision = record !== null;
  const enAttente = configured && !ready;
  const ouverte = ready && configured && (panelOpen || !hasDecision);
  const visible = enAttente || ouverte;

  /* Jamais par-dessus le bouton d'action du haut de page. Panneau déplié, le
     visiteur l'a demandé : il reste affiché. */
  const masque = useMasqueParAction(cardRef, visible && !panelOpen);

  /* Le masquage posé par le script ne vaut que pour le premier écran : dès que
     la bannière doit se montrer (révocation, réouverture depuis la page
     Cookies), il est levé. Avant peinture, pour ne pas perdre la première
     image de l'entrée. */
  useLayoutEffect(() => {
    if (ouverte) {
      document.documentElement.removeAttribute(CONSENT_DECIDED_ATTRIBUTE);
    }
  }, [ouverte]);

  /* Fermeture par Échap. Deux comportements, et la nuance compte :
     - un choix existe déjà (panneau rouvert) : Échap referme tout, le choix
       précédent reste en vigueur ;
     - aucun choix : Échap replie le panneau et REVIENT au premier écran, il ne
       fait pas disparaître la bannière. Une bannière qu'on peut congédier sans
       choisir vaut consentement implicite. */
  useEffect(() => {
    if (!visible) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (panelOpen) closePanel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [closePanel, panelOpen, visible]);

  /* Le focus n'entre dans la carte QUE quand le panneau est déplié : au premier
     écran, la bannière ne doit pas voler le focus à la page qu'on est en train
     de lire. */
  useEffect(() => {
    if (!panelOpen) return;
    focusablesIn(cardRef.current)[0]?.focus({ preventScroll: true });
  }, [panelOpen]);

  const onKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (!panelOpen || event.key !== "Tab") return;
      const nodes = focusablesIn(cardRef.current);
      if (nodes.length === 0) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      const active = document.activeElement;
      if (event.shiftKey ? active === first : active === last) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus({ preventScroll: true });
      }
    },
    [panelOpen],
  );

  const transition = reduceMotion
    ? { duration: 0 }
    : { duration: 0.36, ease: EASE };

  /* « Accepter » et « Enregistrer mes choix » : même géométrie. */
  const decisionButton =
    "flex min-h-[36px] flex-none items-center justify-center rounded-control px-[16px] " +
    "text-[11px] font-semibold uppercase leading-[1.2] tracking-[-0.01em] " +
    "transition-[opacity,scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:opacity-85 active:scale-[0.97] motion-reduce:transition-none";

  /* LE REFUS : un lien texte, mais en blanc plein, souligné, et d'une cible
     tactile de 44 px obtenue par un débord vertical invisible. Grisé ou
     minuscule, il deviendrait le refus « plus difficile » que la CNIL
     sanctionne. */
  const refusLink =
    "relative inline-flex cursor-pointer items-center text-[12px] font-medium leading-[1.2] tracking-[-0.01em] " +
    "text-foreground underline decoration-white/50 underline-offset-[3px] " +
    "before:absolute before:-inset-y-[12px] before:inset-x-0 before:content-[''] " +
    "transition-[text-decoration-color] duration-200 hover:decoration-white motion-reduce:transition-none";

  const inlineLink =
    "cursor-pointer text-white/70 underline decoration-white/30 underline-offset-[3px] " +
    "transition-colors duration-200 hover:text-accent motion-reduce:transition-none";

  const linkButton =
    "inline-flex min-h-[44px] items-center whitespace-pre text-[12px] font-medium uppercase " +
    "leading-[1.2] tracking-[-0.01em] text-white/70 underline decoration-white/25 underline-offset-[3px] " +
    "transition-[color,text-decoration-color,text-underline-offset] duration-200 " +
    "hover:text-foreground hover:decoration-white hover:underline-offset-4 motion-reduce:transition-none";

  /* Les deux décisions, dans cet ordre partout : le refus d'abord. */
  const decisions = (
    <div className="flex flex-1 items-center justify-between gap-[16px] tablet:flex-none tablet:justify-end">
      <button type="button" onClick={rejectAll} className={refusLink}>
        {consentCopy.rejectAll}
      </button>
      <button
        type="button"
        onClick={acceptAll}
        className={`${decisionButton} bg-accent text-accent-ink`}
      >
        {consentCopy.acceptAll}
      </button>
    </div>
  );

  return (
    <AnimatePresence>
      {visible ? (
        <motion.div
          key="consent-banner"
          /* Rendue au serveur, l'entrée est CSS (`[data-consent-ui][data-consent-attente]`) : un état
             initial framer-motion serait écrit masqué dans le HTML et
             n'animerait qu'à l'hydratation. */
          initial={
            enAttente
              ? false
              : reduceMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 24 }
          }
          animate={{ opacity: 1, y: 0 }}
          exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 24 }}
          transition={transition}
          data-consent-ui=""
          data-consent-attente={enAttente ? "" : undefined}
          /* PLACEMENT. Téléphone : collée en bas, pleine largeur à 12 px des
             bords, zone sûre de l'iPhone comprise. Au-delà : coin bas droit,
             à la largeur de son contenu (une ligne).

             CLICS. `pointer-events-none` sur l'enveloppe, `auto` sur la carte :
             l'enveloppe fait toute la largeur de la fenêtre. Sans cela, la bande
             vide à côté de la carte avalerait les clics sur le contenu. */
          className="pointer-events-none fixed inset-x-[12px] bottom-[max(12px,env(safe-area-inset-bottom))] z-[60] flex justify-end tablet:inset-x-[24px] tablet:bottom-[24px] desktop:inset-x-[16px] desktop:bottom-[16px]"
        >
          <div
            ref={cardRef}
            onKeyDown={onKeyDown}
            role={panelOpen ? "dialog" : "region"}
            aria-modal={panelOpen || undefined}
            aria-labelledby={titleId}
            aria-describedby={descriptionId}
            data-masque={masque ? "" : undefined}
            inert={masque}
            /* Même matière que le panneau du menu flottant : fond très sombre
               translucide, flou d'arrière-plan, filet 1px en pseudo-élément
               (jamais un `border`, qui décalerait la boîte). Masquée, elle
               glisse sous le bord de l'écran. */
            className={
              "relative w-full overflow-hidden rounded-card bg-[rgba(23,23,23,0.94)] [backdrop-filter:blur(9px)] before:pointer-events-none before:absolute before:inset-0 before:z-[2] before:rounded-[inherit] before:border before:border-[rgba(255,255,255,0.12)] before:content-[''] " +
              /* Sortie et retour en ease-out franc, sous 300 ms : elle répond au
                 défilement, elle ne doit pas traîner derrière. */
              "transition-[translate,opacity] duration-[240ms] ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none " +
              (panelOpen ? "tablet:max-w-[400px] " : "tablet:w-auto tablet:max-w-[680px] ") +
              (masque
                ? "pointer-events-none translate-y-[calc(100%+24px)] opacity-0"
                : "pointer-events-auto")
            }
          >
            {/* HAUTEUR BORNÉE, avec défilement interne. Le panneau déplié
                mesure près de 700 px : sur un téléphone court (360 × 640) il
                dépasserait la fenêtre et ses décisions deviendraient
                inatteignables — c'est-à-dire un refus impossible. */}
            <div className="relative z-[1] flex max-h-[calc(calc(100svh/var(--zoom-ecran,1))-120px)] flex-col gap-[10px] overflow-y-auto p-[10px] pl-[16px]">
              {panelOpen ? (
                <>
                  <div className="flex flex-col gap-[8px] pt-[6px]">
                    <p className="whitespace-pre text-[12px] font-medium uppercase leading-[1.2] tracking-[-0.01em] text-white/60">
                      {consentCopy.eyebrow}
                    </p>
                    <h2
                      id={titleId}
                      className="accent-room text-[18px] font-semibold uppercase leading-[1.05] tracking-[-0.03em] text-foreground"
                    >
                      {consentCopy.title}
                    </h2>
                    <p
                      id={descriptionId}
                      className="text-[12px] font-medium leading-[1.35] tracking-[-0.01em] text-white/70"
                    >
                      {consentCopy.bodyPanel}{" "}
                      <Link href={consentCopy.policyHref} className={inlineLink}>
                        {consentCopy.policyLabel}
                      </Link>
                      .
                    </p>
                  </div>
                  <AnimatePresence initial={false}>
                    <PreferencesPanel
                      key="consent-panel"
                      initial={choices}
                      onSave={save}
                      reduceMotion={Boolean(reduceMotion)}
                      transition={transition}
                      buttonClassName={decisionButton}
                    />
                  </AnimatePresence>
                  <div className="flex flex-row flex-wrap items-center justify-between gap-x-[16px]">
                    <button type="button" onClick={closePanel} className={linkButton}>
                      {hasDecision ? consentCopy.close : consentCopy.back}
                    </button>
                    {hasDecision ? (
                      <button type="button" onClick={revoke} className={linkButton}>
                        {consentCopy.revoke}
                      </button>
                    ) : null}
                  </div>
                  <div className="flex justify-end">{decisions}</div>
                </>
              ) : (
                /* PREMIER ÉCRAN : UNE LIGNE dès la tablette, deux rangées sur
                   téléphone (la phrase, puis les deux décisions). Le titre
                   reste lu par les lecteurs d'écran. */
                <div className="flex flex-col gap-[8px] tablet:flex-row tablet:items-center tablet:gap-[20px]">
                  <h2 id={titleId} className="sr-only">
                    {consentCopy.title}
                  </h2>
                  <p
                    id={descriptionId}
                    className="m-0 min-w-0 pt-[2px] text-[12px] font-medium leading-[1.35] tracking-[-0.01em] text-white/80 tablet:pt-0 tablet:whitespace-nowrap"
                  >
                    {consentCopy.body}{" "}
                    <button type="button" onClick={openPanel} className={inlineLink}>
                      {consentCopy.customise}
                    </button>
                  </p>
                  {decisions}
                </div>
              )}
            </div>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
