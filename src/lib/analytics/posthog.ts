/**
 * PILOTAGE DU SDK PostHog — le seul endroit qui le charge, l'initialise et
 * l'arrête.
 *
 * DEUX RÉGIMES, ET C'EST EUX QU'IL FAUT VÉRIFIER À CHAQUE RELECTURE.
 *
 * 1. SANS CONSENTEMENT (visiteur qui refuse, ou qui n'a pas encore répondu) :
 *    comptage sans cookie exempté de consentement. Le SDK tourne en
 *    `cookieless_mode: "on_reject"` : aucun cookie `ph_…`, aucune entrée
 *    `localStorage`, l'identité de visite est un hachage calculé par PostHog
 *    sur ses serveurs et renouvelé chaque jour. `filtreSansConsentement` ne
 *    laisse partir qu'une liste fermée : vues de page, étapes de réservation,
 *    clics sur les boutons de contact, issue des formulaires, temps et
 *    profondeur de lecture. Ni autocapture, ni carte de chaleur, ni rejeu. Ce
 *    périmètre (audience et activité du site, pour le seul éditeur, sans
 *    identifiant durable) est celui que la CNIL dispense de consentement. Le
 *    visiteur s'y oppose sur la page `/cookies` ou par « Ne pas suivre ».
 *
 * 2. AVEC CONSENTEMENT : mesure complète, cookies et rejeu selon les cases.
 *
 * Pourquoi ce comptage existe (2026-10-26) : un prospect arrivé par une IA
 * n'avait laissé aucune trace, parce que la mesure ne voyait que les visiteurs
 * qui acceptaient, soit quelques-uns par semaine. La provenance de chaque
 * visite est ce qu'on cherche ; elle ne demande aucun identifiant durable.
 *
 * `posthog-js` reste chargé par un `import()` DYNAMIQUE : un import statique
 * s'exécuterait au rendu serveur et avant que le choix soit lu.
 */
import type { PostHog } from "posthog-js";

import {
  POSTHOG_KEY,
  POSTHOG_PROXY_PATH,
  POSTHOG_UI_HOST,
} from "./config";
import { CONSENT_TTL_DAYS, type ConsentChoices } from "./consent";
import { masquerJetons } from "./masque";
import { lireOpposition } from "./opposition";

type Properties = Record<string, unknown>;

let client: PostHog | null = null;
let loading: Promise<PostHog | null> | null = null;
/** Vrai seulement quand le visiteur a accepté la mesure d'audience. */
let consentGranted = false;

/**
 * Ce qui part SANS consentement, énuméré. Tout le reste est jeté avant l'envoi.
 * `consent_updated` y figure pour connaître la part de refus, sans identifiant.
 */
const EVENEMENTS_SANS_CONSENTEMENT = new Set([
  "$pageview",
  "consent_updated",
  /*
   * LES ÉTAPES DE LA RÉSERVATION, depuis le 2026-11-22. Sans elles, l'entonnoir
   * de `/rdv` ne voyait que les visiteurs qui acceptent la mesure : 4 sur 123
   * en un mois, impossible de dire où les autres repartaient. Ces événements
   * ne portent ni clic libre, ni défilement, ni rien de ce que le visiteur
   * saisit : le sujet, un délai en jours, une durée, un motif d'échec. Ils
   * restent sous le même hachage du jour, sans cookie.
   */
  "rdv_viewed",
  "rdv_type_selected",
  "rdv_slots_loaded",
  "rdv_slots_failed",
  "rdv_slot_selected",
  "rdv_form_started",
  "rdv_confirmed",
  "rdv_failed",
  /*
   * LES CONVERSIONS ET LA LECTURE, depuis le 2026-12-09. Sans elles, la mesure
   * exemptée disait d'où venaient les visiteurs mais pas s'ils appelaient,
   * écrivaient ou lisaient la page : la question que pose Eliott chaque
   * semaine. Ces événements restent dans la finalité exemptée (mesurer
   * l'audience et l'activité du site, pour le seul éditeur) : un clic sur un
   * bouton de contact, l'issue d'un formulaire sans rien de ce qui y est écrit,
   * le temps actif et la profondeur de lecture à la sortie. Ni autocapture, ni
   * carte de chaleur, ni rejeu : ceux-là restent sous consentement.
   */
  "$pageleave",
  "cta_clicked",
  "contact_phone_clicked",
  "contact_email_clicked",
  "form_submitted",
  "form_succeeded",
  "form_failed",
]);

/**
 * Droit d'opposition au comptage sans cookie : le signal « Ne pas suivre » ou
 * Global Privacy Control du navigateur. Le SDK, lui, le traite comme un refus
 * et compterait encore sans cookie ; c'est ici qu'il devient « rien du tout ».
 */
function oppositionSignalee(): boolean {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { globalPrivacyControl?: unknown };
  const win = window as Window & { doNotTrack?: unknown };
  return (
    lireOpposition() ||
    nav.doNotTrack === "1" ||
    win.doNotTrack === "1" ||
    nav.globalPrivacyControl === true
  );
}

/**
 * VISITES AUTOMATISÉES, jamais mesurées.
 *
 * Mesuré sur novembre 2026 : 48 % des événements venaient de navigateurs
 * pilotés, surtout les antivirus de messagerie qui ouvrent le lien `/rdv` de
 * chaque mail envoyé. Signature : Chrome Windows, fuseau Los Angeles ou UTC,
 * aux heures d'envoi, aucun clic, aucun formulaire, aucun consentement. Ils
 * gonflaient les visites et faussaient l'entonnoir de réservation.
 * `navigator.webdriver` couvre Playwright et Selenium, le fuseau couvre les
 * scanners qui le masquent (ceux en UTC sont écartés par le filtre du projet). Le site vise des TPE françaises : un vrai visiteur
 * réglé sur Los Angeles est une perte acceptable.
 */
/* UTC n'y est pas : les tests et la CI tournent en UTC, et le filtre du projet
   PostHog écarte déjà ces visites à la lecture. */
const FUSEAUX_AUTOMATISES = new Set(["America/Los_Angeles", "Etc/Unknown"]);

export function visiteAutomatisee(): boolean {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { webdriver?: unknown };
  if (nav.webdriver === true) return true;
  /* Lu sur `window.Intl` et non sur l'`Intl` global : hors navigateur (tests,
     CI en UTC), le fuseau de la machine ne dit rien du visiteur. */
  const intl = (window as Window & { Intl?: typeof Intl }).Intl;
  if (!intl) return false;
  try {
    return FUSEAUX_AUTOMATISES.has(intl.DateTimeFormat().resolvedOptions().timeZone);
  } catch {
    return false;
  }
}

export function filtreSansConsentement<T extends { event: string }>(
  event: T | null,
): T | null {
  if (!event) return event;
  /* L'OPPOSITION CHOISIE SUR LA PAGE COOKIES COUPE TOUT, accord compris : la
     page promet « il n'envoie plus rien », rejeu de session inclus (ses
     `$snapshot` passent aussi par ce filtre). « Ne pas suivre » et GPC, réglés
     une fois pour tous les sites, cèdent en revanche devant un accord donné
     ici. */
  if (lireOpposition()) return null;
  if (consentGranted) return event;
  if (oppositionSignalee()) return null;
  return EVENEMENTS_SANS_CONSENTEMENT.has(event.event) ? event : null;
}

/**
 * Dernier filtre avant l'envoi : le consentement d'abord, puis le jeton de
 * gestion d'un rendez-vous masqué partout où une URL le porterait.
 */
export function avantEnvoi<T extends { event: string }>(event: T | null): T | null {
  const retenu = filtreSansConsentement(event);
  return retenu ? masquerJetons(retenu) : null;
}

/*
 * ÉTAT « la mesure tourne », exposé comme un MAGASIN EXTERNE.
 *
 * Le démarrage est asynchrone (import dynamique), donc React ne peut pas le
 * déduire de ses propres props. Le passer par `useSyncExternalStore` plutôt que
 * par un `setState` dans un effet est ce qui permet à `AnalyticsRuntime` de ne
 * faire, dans son effet, que ce qu'un effet doit faire : synchroniser un
 * système externe. Voir `react-hooks/set-state-in-effect`.
 */
let running = false;
const listeners = new Set<() => void>();

/*
 * RÉGIME EN COURS, publié APRÈS la bascule du SDK. Les vues de page se
 * remontent sur lui et non sur le choix lu dans le consentement : React lance
 * l'effet de l'enfant avant celui du parent, une vue remontée sur le choix
 * partirait donc avant `grantConsent`, encore filtrée.
 */
export type Regime = "sans-cookie" | "complet";
let regime: Regime = "sans-cookie";

function emit(): void {
  for (const listener of listeners) listener();
}

function notify(next: boolean): void {
  if (running === next) return;
  running = next;
  emit();
}

function setRegime(next: Regime): void {
  if (regime === next) return;
  regime = next;
  emit();
}

export function getRegimeSnapshot(): Regime {
  return regime;
}

export function getRegimeServerSnapshot(): Regime {
  return "sans-cookie";
}

export function subscribeAnalytics(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getAnalyticsSnapshot(): boolean {
  return running;
}

/** Rien ne tourne au rendu serveur, par construction. */
export function getAnalyticsServerSnapshot(): boolean {
  return false;
}

/**
 * Sélecteur des textes MASQUÉS dans les rejeux de session.
 *
 * `maskAllInputs` couvre les champs de saisie. Il ne couvre PAS le texte déjà
 * présent dans la page, or c'est là que se trouve le reste : une confirmation
 * d'envoi qui répète le message, une adresse e-mail affichée après soumission,
 * un récapitulatif. Tout élément portant `data-ph-mask` ou la classe `ph-mask`
 * est remplacé par des astérisques dans le rejeu, et `ph-no-capture` retire
 * carrément l'élément de l'enregistrement.
 */
const MASK_TEXT_SELECTOR =
  "[data-ph-mask], .ph-mask, [data-sensitive], input, textarea, select";

function sessionRecordingOptions() {
  return {
    // Toutes les saisies masquées, sans exception ni liste d'autorisation.
    maskAllInputs: true,
    maskInputOptions: {
      color: true,
      date: true,
      "datetime-local": true,
      email: true,
      month: true,
      number: true,
      range: true,
      search: true,
      tel: true,
      text: true,
      time: true,
      url: true,
      week: true,
      textarea: true,
      select: true,
      password: true,
    },
    maskTextSelector: MASK_TEXT_SELECTOR,
    blockClass: "ph-no-capture",
    // Les polices sont déjà servies par le site : les embarquer dans chaque
    // rejeu alourdit sans rien apporter.
    collectFonts: false,
  } as const;
}

/**
 * Démarre la mesure dans le régime qui correspond au choix, ou y bascule si
 * elle tourne déjà. Idempotent. Retourne `null` si aucune clé n'est configurée
 * — cas normal, pas une erreur.
 */
export async function startAnalytics(
  choices: ConsentChoices,
  /* Points d'injection des tests : le SDK réel ne tourne pas hors navigateur,
     et la clé est figée au chargement de `config.ts`. */
  charger: () => Promise<{ default: PostHog }> = () => import("posthog-js"),
  cle: string = POSTHOG_KEY,
): Promise<PostHog | null> {
  if (typeof window === "undefined") return null;
  if (cle === "") return null;
  if (visiteAutomatisee()) return null;

  if (!choices.analytics) {
    /* Refus ou révocation alors que la mesure complète tournait : on efface
       ce qu'elle avait posé avant de repasser en comptage sans cookie. */
    if (consentGranted) revokeConsent();
    else purgePostHogStorage();
  }
  consentGranted = choices.analytics;

  if (!consentGranted && oppositionSignalee()) return client;

  if (client) {
    if (choices.analytics) grantConsent(client);
    setReplayEnabled(choices.replay);
    return client;
  }
  if (loading) return loading;

  loading = charger()
    .then(({ default: posthog }) => {
      posthog.init(cle, {
        /* Ingestion via le proxy same-origin (cf. `config.ts` et le rewrite de
           `next.config.ts`). L'hôte PostHog réel n'apparaît nulle part dans le
           navigateur. */
        api_host: POSTHOG_PROXY_PATH,
        /* Cible des liens du toolbar et des heatmaps : l'INTERFACE, pas
           l'ingestion. Sans elle, « ouvrir dans PostHog » pointe sur l'origine
           du site et ne mène nulle part. */
        ui_host: POSTHOG_UI_HOST,
        /* Jeu de défauts ÉPINGLÉ. Sans épinglage, une mise à jour de
           `posthog-js` peut changer un comportement par défaut — les versions
           récentes activent par exemple la capture des corps de requêtes
           réseau dans le rejeu. Sur un site qui recevra des messages de
           prospects, ce genre de bascule silencieuse est exactement ce qu'il
           ne faut pas. Toute montée de version se fait donc en relisant le
           journal des défauts. */
        defaults: "2025-05-24",

        /* Les vues sont émises À LA MAIN (voir PageViewTracker) : l'App Router
           ne recharge pas le document, la capture automatique manquerait toutes
           les navigations internes ou les compterait de travers. */
        capture_pageview: false,
        capture_pageleave: false,

        /* Autocapture : tous les clics, changements et soumissions, sans avoir
           rien à instrumenter. C'est le filet — les événements nommés du
           registre sont la mesure, l'autocapture est ce qui rattrape ce qu'on
           n'avait pas prévu de mesurer. */
        autocapture: true,
        rageclick: true,
        enable_heatmaps: true,
        capture_performance: { web_vitals: true },

        /* Rejeu de session : monté ou non selon la SECONDE case, et jamais
           sans la première. */
        disable_session_recording: !(consentGranted && choices.replay),
        session_recording: sessionRecordingOptions(),

        /* Aucun profil de personne tant que rien n'identifie le visiteur. Le
           site reste donc en mesure ANONYME de bout en bout ; le point
           d'accroche `identifyVisitor()` plus bas est le seul moment où cela
           peut changer, et il n'est pas branché aujourd'hui. */
        person_profiles: "identified_only",

        persistence: "localStorage+cookie",
        /* Même durée que le consentement : ni le choix ni ce qu'il autorise ne
           survit au-delà de six mois. */
        cookie_expiration: CONSENT_TTL_DAYS,
        secure_cookie: window.location.protocol === "https:",
        /* Les sondages et l'analyse d'erreurs distante ne sont pas demandés :
           moins de code téléchargé, moins de surface. */
        disable_surveys: true,
        /* Signal « Do Not Track » du navigateur respecté : il ne remplace pas
           le consentement, il s'y ajoute. Sans consentement, il coupe aussi
           le comptage sans cookie (voir `oppositionSignalee`). */
        respect_dnt: true,
        /* Sans réponse du visiteur, le SDK démarre « refusé », donc en
           comptage sans cookie. Il ne passe aux cookies qu'au
           consentement (`grantConsent`). Le réglage « cookieless server hash
           mode » du projet PostHog doit être actif, sinon ces visites sont
           jetées à la réception. */
        opt_out_capturing_by_default: true,
        cookieless_mode: "on_reject",
        before_send: avantEnvoi,
      });

      if (consentGranted) grantConsent(posthog);
      client = posthog;
      notify(true);
      return posthog;
    })
    .catch(() => {
      // Un échec de chargement (réseau coupé, bloqueur agressif) ne doit RIEN
      // casser : le site continue, la mesure est simplement absente.
      loading = null;
      return null;
    });

  return loading;
}

/** Passe en mesure complète : cookies, identifiant de visite, rejeu permis. */
function grantConsent(posthog: PostHog): void {
  posthog.set_config({ disable_persistence: false, disable_cookie: false });
  // `captureEventName: false` : un `$opt_in` automatique polluerait les
  // entonnoirs avec un événement qui ne veut rien dire côté visiteur.
  posthog.opt_in_capturing({ captureEventName: false });
  setRegime("complet");
}

/**
 * Révocation : retour au comptage sans cookie, et effacement de ce que la mesure
 * complète avait posé.
 *
 * `opt_out_capturing()` fait repasser le SDK sans cookie, `reset(true)` jette
 * l'identifiant et les propriétés persistées. Les entrées `localStorage`/cookies
 * de PostHog qui subsisteraient sont retirées juste après, parce qu'une
 * révocation qui laisse le cookie en place n'est pas une révocation.
 */
function revokeConsent(): void {
  consentGranted = false;
  setRegime("sans-cookie");
  if (client) {
    try {
      client.stopSessionRecording();
      client.opt_out_capturing();
      /* COUPER LA PERSISTANCE AVANT DE PURGER, ET PAS APRÈS.
         MESURÉ : avec l'ordre inverse, l'entrée `ph_…` et son cookie étaient
         effacés puis RÉÉCRITS dans la foulée — le SDK reste vivant en mémoire
         et resauvegarde son état après un `reset()`. Une révocation laissait
         donc le cookie en place, ce qui est exactement ce qu'elle est censée
         empêcher. */
      client.set_config({ disable_persistence: true, disable_cookie: true });
      client.reset(true);
    } catch {
      /* SDK à moitié initialisé : le nettoyage ci-dessous suffit. */
    }
  }
  purgePostHogStorage();
}

/** Retire toute trace de stockage laissée par PostHog sur cette origine. */
export function purgePostHogStorage(): void {
  if (typeof window === "undefined") return;
  try {
    const keys: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key && (key.startsWith("ph_") || key.startsWith("__ph_")))
        keys.push(key);
    }
    for (const key of keys) window.localStorage.removeItem(key);
  } catch {
    /* stockage indisponible */
  }
  try {
    for (const entry of document.cookie.split(";")) {
      const name = entry.split("=")[0]?.trim();
      if (!name || !(name.startsWith("ph_") || name.startsWith("__ph_")))
        continue;
      document.cookie = `${name}=; Max-Age=0; path=/`;
      document.cookie = `${name}=; Max-Age=0; path=/; domain=${window.location.hostname}`;
    }
  } catch {
    /* cookies indisponibles */
  }
}

/** Bascule le rejeu sans redémarrer le SDK (cas : décochage dans le panneau). */
export function setReplayEnabled(enabled: boolean): void {
  if (!client) return;
  try {
    if (enabled && consentGranted) client.startSessionRecording();
    else client.stopSessionRecording();
  } catch {
    /* rien à faire : le rejeu n'est pas critique */
  }
}

export function getAnalyticsClient(): PostHog | null {
  return client;
}

/**
 * Émission d'un événement. Silencieuse et sans effet si la mesure n'est pas
 * démarrée — c'est ce qui permet d'appeler `capture()` depuis n'importe où sans
 * jamais tester le consentement sur place.
 */
export function capture(event: string, properties?: Properties): void {
  if (!client) return;
  try {
    client.capture(event, properties);
  } catch {
    /* une mesure qui échoue ne casse jamais une interaction */
  }
}

/**
 * POINT D'ACCROCHE D'IDENTIFICATION — délibérément NON BRANCHÉ.
 *
 * Le site reste anonyme tant qu'aucun formulaire n'est soumis. Le jour où le
 * formulaire de contact existe et aboutit, c'est cette fonction qu'il faut
 * appeler avec l'adresse saisie, et à ce moment-là SEULEMENT : appeler
 * `identify` plus tôt créerait un profil pour chaque visiteur de passage, ce
 * que `person_profiles: "identified_only"` sert justement à éviter.
 *
 * L'adresse e-mail est un identifiant stable et déjà connu d'Eliott (le
 * prospect vient de la lui donner) ; elle est passée telle quelle en
 * `distinct_id`, ce qui raccorde la session anonyme au prospect nommé. Voir la
 * section « Identification » de `docs/ANALYTICS.md`.
 */
export function identifyVisitor(
  email: string,
  properties?: Properties,
): void {
  if (!client || !consentGranted) return;
  const normalised = email.trim().toLowerCase();
  if (normalised === "") return;
  try {
    client.identify(normalised, { email: normalised, ...properties });
  } catch {
    /* voir capture */
  }
}
