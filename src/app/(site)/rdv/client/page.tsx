/**
 * `/rdv/client` — les rendez-vous des clients en cours : point rapide,
 * démonstration, présentation d'une proposition, point d'étape.
 *
 * UN SEUL LIEN à leur envoyer (décision d'Eliott du 2026-11-12), et un
 * formulaire réduit : seuls le nom et l'e-mail sont exigés, le téléphone et la
 * ligne libre sont facultatifs. `?sujet=point-rapide|demonstration|proposition|
 * point-d-etape` présélectionne le bouton. Page non indexée.
 *
 * LIEN PERSONNEL (2026-12-14) : `?c=<jeton>`, fabriqué par le cockpit sur la
 * fiche du client. Le serveur demande au cockpit qui est derrière ; le client
 * voit son nom au lieu des champs et n'a plus qu'à choisir son créneau. Jeton
 * faux ou cockpit muet : le formulaire ordinaire, sans un mot d'erreur.
 */
import type { Metadata } from "next";
import { Suspense } from "react";
import { SvgSprite } from "@/components/SvgSprite";
import { FloatingNav, Footer, Header } from "@/components/layout";
import { ReservationAvecSujet } from "@/components/rendez-vous/ReservationAvecSujet";
import { CLASSE_LIBELLE, CLASSE_TEXTE, ReservationRendezVous } from "@/components/rendez-vous/ReservationRendezVous";
import { rendezVousContent } from "@/content/rendez-vous";
import { content } from "@/lib/content";
import { clientAffiche, estJetonClient, prenom } from "@/lib/rendez-vous/client-connu";
import { lireClient } from "@/lib/rendez-vous/cockpit";
import { resoudreConfiguration, typesClient } from "@/lib/rendez-vous/config";

const contenu = rendezVousContent;

export const metadata: Metadata = {
  title: { absolute: contenu.client.metaTitre },
  description: contenu.client.metaDescription,
  robots: { index: false, follow: false },
};

/** Le jeton du lien personnel, lu et vérifié au cockpit ; rien sinon. */
async function clientDuLien(brut: string | string[] | undefined) {
  const jeton = typeof brut === "string" && estJetonClient(brut) ? brut : undefined;
  if (!jeton) return { jeton: undefined, client: undefined };
  const lu = await lireClient(jeton);
  // Un jeton refusé ne rattache rien : on ne le renvoie pas avec la réservation.
  if (!lu.ok) return { jeton: lu.raison === "indisponible" ? jeton : undefined, client: undefined };
  return { jeton, client: clientAffiche(lu.donnees) };
}

export default async function RdvClient({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [site, { jeton, client }] = await Promise.all([
    content.getSiteConfig(),
    searchParams.then((p) => clientDuLien(p.c)),
  ]);
  const { typesDisponibles } = resoudreConfiguration();
  const types = typesClient(contenu.types.filter((type) => typesDisponibles.includes(type.id)));
  const email = site.contact.email;

  return (
    <>
      <SvgSprite />
      <Header site={site} />
      {/* Cible du lien d'évitement (voir SkipLink.tsx et focus.css). */}
      <main id="main-content" tabIndex={-1}>
        <section className="relative bg-background px-[20px] pb-[90px] pt-[130px] text-foreground tablet:px-[24px] desktop:px-[30px]">
          <div className="mx-auto flex w-full max-w-[860px] flex-col gap-[32px]">
            <div className="flex flex-col gap-[14px]">
              <span className={CLASSE_LIBELLE}>{contenu.client.eyebrow}</span>
              <h1 className="m-0 text-[40px] font-semibold uppercase leading-[0.9] tracking-[-0.05em] tablet:text-[62px]">
                {contenu.client.titre}
              </h1>
              <p className={`${CLASSE_TEXTE} m-0 max-w-[560px]`}>
                {client ? contenu.client.chapeauConnu(prenom(client.nom)) : contenu.client.chapeau}
              </p>
            </div>
            {types.length > 0 ? (
              <Suspense
                fallback={
                  <ReservationRendezVous types={types} emailContact={email} clientConnu={client} jetonClient={jeton} />
                }
              >
                <ReservationAvecSujet types={types} emailContact={email} client clientConnu={client} jetonClient={jeton} />
              </Suspense>
            ) : (
              <p className={`${CLASSE_TEXTE} m-0`}>{contenu.creneaux.indisponible}</p>
            )}
          </div>
        </section>
      </main>
      <Footer sansFormulaire />
      <FloatingNav site={site} />
    </>
  );
}
