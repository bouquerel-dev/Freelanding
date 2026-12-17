/**
 * `POST /api/rendez-vous` — création d'une réservation au cockpit.
 *
 * MÊME ORDRE DE CONTRÔLES que `/api/contact`, du moins cher au plus cher :
 *   origine → type de contenu → débit → corps → piège/temps/champs → captcha →
 *   écriture. Vérifier le captcha avant le débit ferait payer notre quota
 *   anti-robot à chaque requête d'un robot.
 *
 * POURQUOI LE CAPTCHA. Une réservation n'est pas un e-mail de plus dans une boîte : elle POSE un
 * événement dans l'agenda d'Eliott, envoie deux messages et bloque un créneau
 * que personne d'autre ne pourra prendre. Un robot qui remplirait quinze
 * créneaux d'affilée ne coûterait pas du bruit, il coûterait une semaine
 * d'agenda. Absence de clef anti-robot = 503, comme sur le formulaire : jamais
 * un laissez-passer.
 *
 * PAS DE `GET` ICI, et il ne faut jamais en ajouter : la lecture des créneaux a
 * sa propre route (`./creneaux`). Next renvoie 405 sur toute autre méthode.
 */
import { rendezVousContent } from "@/content/rendez-vous";
import { siteConfig } from "@/content/site";
import { creerJournal, empreinte, json, origineEtrangere } from "@/lib/api/reponse";
import { lireFournisseur, resoudreVerificateur } from "@/lib/contact/captcha";
import { EMAIL_CONTACT_PAR_DEFAUT } from "@/lib/contact/mailer";
import { adresseAppelante, creerLimiteur } from "@/lib/contact/rate-limit";
import { completerIdentite, estJetonClient } from "@/lib/rendez-vous/client-connu";
import type { ClientConnu } from "@/lib/rendez-vous/client-connu";
import { creerReservation, lireClient, obtenirDurees, signalerEchec } from "@/lib/rendez-vous/cockpit";
import type { EchecReservation } from "@/lib/rendez-vous/cockpit";
import { CLES_COCKPIT, resoudreConfiguration } from "@/lib/rendez-vous/config";
import { LIMITE_RESERVATION } from "@/lib/rendez-vous/limites";
import { composerNotes, reponsesLisibles } from "@/lib/rendez-vous/questionnaire";
import { validerReservation } from "@/lib/rendez-vous/validation";
import type { MotifRejetReservation } from "@/lib/rendez-vous/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const journaliser = creerJournal("rendez-vous");
const limiteur = creerLimiteur(LIMITE_RESERVATION);

const EMAIL_CONTACT = siteConfig.contact.email || EMAIL_CONTACT_PAR_DEFAUT;

/**
 * Repli affiché chaque fois que la réservation ne peut pas aboutir : deux
 * autres moyens de joindre Eliott, le téléphone d'abord (publié depuis le
 * 2026-08-28, voir `siteConfig.contact.phone`).
 */
const REPLI_DIRECT = `Appelez-moi au ${siteConfig.contact.phone} ou écrivez-moi à ${EMAIL_CONTACT}.`;

/**
 * Message client d'un rejet de validation.
 *
 * Comme sur le formulaire de contact, le piège, le temps de remplissage et
 * l'horodatage partagent LE MÊME message : distinguer les cas apprendrait à un
 * robot lequel de nos contrôles l'a arrêté.
 */
function messageRejet(motif: MotifRejetReservation): {
  message: string;
  champ?: string;
} {
  if (motif.type === "champ_invalide") {
    switch (motif.champ) {
      case "nom":
        return { message: "Indiquez votre nom.", champ: "nom" };
      case "email":
        return {
          message: "Cette adresse e-mail ne semble pas valide.",
          champ: "email",
        };
      case "telephone":
        return {
          message:
            motif.raison === "requis"
              ? rendezVousContent.formulaire.telephoneErreur
              : "Ce numéro de téléphone ne semble pas valide.",
          champ: "telephone",
        };
      case "message":
        return { message: "Votre message est trop long.", champ: "message" };
      case "creneau":
        return {
          message:
            "Ce créneau n’est plus proposé. Choisissez-en un autre dans la liste.",
          champ: "creneau",
        };
      case "duree":
        return {
          message: "Cette durée n’est plus proposée. Choisissez-en une autre.",
          champ: "duree",
        };
      case "type":
        return { message: "Ce type de rendez-vous n’est pas proposé.", champ: "type" };
    }
  }
  return {
    message: `Cette demande n’a pas pu être vérifiée. ${REPLI_DIRECT}`,
  };
}

export async function POST(requete: Request): Promise<Response> {
  if (origineEtrangere(requete)) {
    return json({ message: "Requête refusée." }, 403);
  }

  const typeContenu = requete.headers.get("content-type") ?? "";
  if (!typeContenu.toLowerCase().includes("application/json")) {
    return json({ message: "Requête refusée." }, 415);
  }

  const adresse = adresseAppelante(requete.headers);
  const limite = limiteur.verifier(adresse);
  if (!limite.autorise) {
    journaliser("debit_depasse", {
      appelant: empreinte(adresse),
      reessayerDansS: limite.reessayerDansS,
    });
    return json(
      {
        message:
          "Trop de réservations depuis cette connexion. Réessayez dans quelques minutes, ou écrivez-moi directement.",
      },
      429,
      { "retry-after": String(limite.reessayerDansS) },
    );
  }

  let corps: unknown;
  try {
    corps = await requete.json();
  } catch {
    return json({ message: "Requête refusée." }, 400);
  }

  const { cibles, typesDisponibles } = resoudreConfiguration();
  if (typesDisponibles.length === 0) {
    journaliser("non_configure", { variable: "RDV_TOKEN" });
    return json(
      {
        message: `La prise de rendez-vous en ligne est momentanément indisponible. ${REPLI_DIRECT}`,
      },
      503,
    );
  }

  // LIEN PERSONNEL D'UN CLIENT : le formulaire n'a envoyé ni l'adresse ni le
  // numéro, que le navigateur n'a jamais reçus. On les relit au cockpit et on
  // complète les champs laissés vides. Jeton illisible : formulaire ordinaire.
  const brutJeton = (corps as Record<string, unknown> | null)?.jetonClient;
  const jetonClient = estJetonClient(brutJeton) ? brutJeton : undefined;
  let client: ClientConnu | undefined;
  if (jetonClient) {
    const lu = await lireClient(jetonClient);
    if (lu.ok) client = lu.donnees;
    else journaliser("client_illisible", { raison: lu.raison, detail: lu.detail });
  }

  const validation = validerReservation(client ? completerIdentite(corps, client) : corps, {
    typesAutorises: typesDisponibles,
    maintenantMs: Date.now(),
  });
  if (!validation.ok) {
    journaliser("rejet_validation", {
      motif: validation.motif.type,
      appelant: empreinte(adresse),
    });
    const { message, champ } = messageRejet(validation.motif);
    return json(champ ? { message, champ } : { message }, 400);
  }
  const { reservation, signaux } = validation;
  if (signaux.length > 0) {
    // Indices seulement : le captcha tranche (voir `SignalRobot`).
    journaliser("signal_robot", {
      signaux: signaux.join(","),
      appelant: empreinte(adresse),
    });
  }

  /** Alerte Eliott ; ne lève jamais, ne retient la réponse que cinq secondes au plus. */
  const alerter = async (motif: string, cibleCockpit: string) => {
    const echec: EchecReservation = {
      cible: cibleCockpit,
      motif,
      debutUtc: reservation.debutUtc,
      nom: reservation.nom,
      email: reservation.email,
      ...(reservation.telephone ? { telephone: reservation.telephone } : {}),
    };
    const parti = await signalerEchec(echec);
    if (!parti) journaliser("alerte_non_partie", { motif, contact: empreinte(reservation.email) });
  };
  const cibleAlerte = CLES_COCKPIT[reservation.type];

  const jeton =
    typeof (corps as Record<string, unknown>).jetonCaptcha === "string"
      ? ((corps as Record<string, unknown>).jetonCaptcha as string)
      : undefined;

  const verificateur = resoudreVerificateur({
    fournisseur: lireFournisseur(corps),
    action: "rendez_vous",
  });
  const captcha = await verificateur.verifier(jeton, adresse);
  if (!captcha.ok) {
    journaliser("captcha_refuse", {
      fournisseur: verificateur.nom,
      raison: captcha.raison,
      codes: captcha.codes?.join(",") ?? "",
      contact: empreinte(reservation.email),
    });
    if (captcha.raison === "non_configure") {
      await alerter("captcha_non_configure", cibleAlerte);
      return json(
        {
          message: `La prise de rendez-vous en ligne est momentanément indisponible. ${REPLI_DIRECT}`,
        },
        503,
      );
    }
    // Un refus sans autre indice de robot est sans doute un humain mal noté :
    // Eliott le sait et rappelle. Avec indices, c'est un robot : rien.
    if (signaux.length === 0) await alerter(`captcha_${captcha.raison}`, cibleAlerte);
    return json(
      {
        message: `La vérification anti-robot n’a pas abouti. ${REPLI_DIRECT}`,
        // Nommé pour la mesure : `rdv_failed.field = jetonCaptcha` sépare un
        // refus anti-robot d'une validation trop stricte.
        champ: "jetonCaptcha",
      },
      403,
    );
  }

  // `typesDisponibles` vient d'être calculé à partir de `cibles`, et la
  // validation n'accepte que des types de cette liste : la cible existe donc
  // forcément. Le garde ci-dessous n'est pas défensif pour rien, il évite un
  // `!` non typé et fait tenir la promesse « aucun `any`, aucune assertion ».
  const cible = cibles[reservation.type];
  if (!cible) {
    return json(
      {
        message: `La prise de rendez-vous en ligne est momentanément indisponible. ${REPLI_DIRECT}`,
      },
      503,
    );
  }

  // DURÉE VÉRIFIÉE CONTRE LE COCKPIT, pas contre ce que le client a cru voir.
  // Durées illisibles : la durée demandée part quand même, et c'est le cockpit
  // qui la refuse s'il ne la propose pas. La retirer en silence réserverait
  // une autre durée que celle affichée au prospect.
  const durees = await obtenirDurees(cible);
  if (
    reservation.duree !== undefined &&
    durees &&
    !durees.options.includes(reservation.duree)
  ) {
    journaliser("rejet_validation", { motif: "duree_hors_liste" });
    const { message, champ } = messageRejet({
      type: "champ_invalide",
      champ: "duree",
      raison: "hors_liste",
    });
    return json({ message, champ }, 400);
  }

  const creation = await creerReservation({
    cible,
    debutUtc: reservation.debutUtc,
    ...(reservation.duree !== undefined ? { duree: reservation.duree } : {}),
    nom: reservation.nom,
    email: reservation.email,
    ...(reservation.telephone ? { telephone: reservation.telephone } : {}),
    ...(client ? { entreprise: client.entreprise } : {}),
    ...(jetonClient ? { jetonClient } : {}),
    // Le téléphone reste AUSSI en tête des notes : c'est elles que l'agenda montre.
    notes: composerNotes(reservation),
    reponses: reponsesLisibles(reservation),
  });

  if (!creation.ok) {
    journaliser("reservation_echouee", {
      type: reservation.type,
      raison: creation.raison,
      statut: creation.raison === "refuse" ? creation.statut : 0,
      detail: creation.detail,
      contact: empreinte(reservation.email),
    });
    // 409 au cockpit = créneau pris entre l'affichage et la confirmation.
    // C'est le seul cas où le prospect peut agir tout seul : on le lui dit.
    if (creation.raison === "refuse" && creation.statut === 409) {
      return json(
        {
          message:
            "Ce créneau vient d’être pris. Choisissez-en un autre dans la liste.",
          champ: "creneau",
        },
        409,
      );
    }
    await alerter(
      creation.raison === "refuse"
        ? `cockpit_${creation.statut}_${creation.detail}`
        : `cockpit_indisponible_${creation.detail}`,
      cible,
    );
    return json(
      { message: `Le rendez-vous n’a pas pu être enregistré. ${REPLI_DIRECT}` },
      creation.raison === "indisponible" ? 504 : 502,
    );
  }

  journaliser("reservation_creee", {
    type: reservation.type,
    uid: creation.donnees.uid,
  });
  // L'écran de confirmation en a besoin : heure, visio, ajout à l'agenda, page de gestion.
  const { rendezVous } = creation.donnees;
  return json(rendezVous ? { ok: true, rendezVous } : { ok: true }, 200);
}
