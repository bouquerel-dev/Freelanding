"use client";

import { useId, useSyncExternalStore } from "react";

import { reglagesCookies as T } from "@/content/page-cookies";
import { CONSENT_ALL_DENIED, CONSENT_ALL_GRANTED } from "@/lib/analytics/consent";
import {
  CONSENT_UNKNOWN,
  getConsentServerSnapshot,
  getConsentSnapshot,
  saveConsentChoices,
  subscribeConsent,
} from "@/lib/analytics/consent-store";
import {
  abonnerOpposition,
  ecrireOpposition,
  lireOpposition,
  oppositionServeur,
} from "@/lib/analytics/opposition";
import { CONSENT_OPEN_EVENT } from "./ConsentProvider";
import { ConsentSwitch } from "./ConsentSwitch";

/**
 * RÉGLAGE DES COOKIES, en tête de la page `/cookies`.
 *
 * HORS DE `ConsentProvider` : la page est rendue dans le contenu, le
 * fournisseur vit en fin de document (`SiteAnalytics`). Le bloc lit donc le
 * MÊME magasin que lui (`consent-store`) : un choix fait ici met à jour la
 * bannière et la mesure dans la seconde, sans recharger, et l'inverse aussi.
 *
 * Sur cette page, accepter et refuser sont deux boutons de même géométrie : le
 * visiteur est venu exprès pour choisir. « Réglages détaillés » rouvre le
 * panneau de la bannière, qui porte les deux finalités séparément.
 */
const dateCourte = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

export function GestionCookies() {
  const snapshot = useSyncExternalStore(
    subscribeConsent,
    getConsentSnapshot,
    getConsentServerSnapshot,
  );
  const oppose = useSyncExternalStore(abonnerOpposition, lireOpposition, oppositionServeur);
  const idOpposition = useId();
  const idOppositionAide = useId();

  const pret = snapshot !== CONSENT_UNKNOWN;
  const record = pret ? snapshot : null;

  const etat = !pret
    ? T.etat.attente
    : record === null
      ? T.etat.aucun
      : `${T.etat.depuis} ${dateCourte.format(new Date(record.decidedAt))}\u00a0: ${
          record.choices.analytics
            ? record.choices.replay
              ? T.etat.accepteAvecRejeu
              : T.etat.accepte
            : T.etat.refuse
        }.`;

  const bouton =
    "flex min-h-[44px] items-center justify-center rounded-control px-[18px] text-[12px] font-semibold uppercase leading-[1.2] tracking-[-0.01em] transition-[opacity,scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:opacity-85 active:scale-[0.97] motion-reduce:transition-none";

  return (
    <section
      aria-labelledby={`${idOpposition}-titre`}
      className="flex flex-col gap-[20px] rounded-card bg-background p-[20px] text-foreground tablet:p-[28px]"
    >
      <div className="flex flex-col gap-[8px]">
        <h2
          id={`${idOpposition}-titre`}
          className="m-0 text-[22px] font-semibold uppercase leading-[1] tracking-[-0.03em]"
        >
          {T.titre}
        </h2>
        <p aria-live="polite" className="m-0 text-[15px] font-medium leading-[1.4] tracking-[-0.01em] text-white/80">
          {etat}
        </p>
      </div>

      <div className="flex flex-wrap gap-[10px]">
        <button
          type="button"
          onClick={() => saveConsentChoices(CONSENT_ALL_DENIED)}
          className={`${bouton} bg-foreground text-background`}
        >
          {T.refuser}
        </button>
        <button
          type="button"
          onClick={() => saveConsentChoices(CONSENT_ALL_GRANTED)}
          className={`${bouton} bg-accent text-accent-ink`}
        >
          {T.accepter}
        </button>
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event(CONSENT_OPEN_EVENT))}
          className={`${bouton} border border-white/25 text-foreground`}
        >
          {T.reglages}
        </button>
      </div>

      <div className="flex items-start justify-between gap-[16px] border-t border-white/10 pt-[16px]">
        <div className="flex flex-col gap-[4px]">
          <p
            id={idOpposition}
            className="m-0 text-[12px] font-semibold uppercase leading-[1.2] tracking-[-0.01em]"
          >
            {T.opposition.libelle}
          </p>
          <p
            id={idOppositionAide}
            className="m-0 max-w-[460px] text-[13px] font-medium leading-[1.4] tracking-[-0.01em] text-white/70"
          >
            {oppose ? T.opposition.oppose : T.opposition.actif}
          </p>
        </div>
        <ConsentSwitch
          checked={!oppose}
          onChange={(compter) => ecrireOpposition(!compter)}
          labelId={idOpposition}
          describedById={idOppositionAide}
        />
      </div>
    </section>
  );
}
