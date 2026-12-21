import { Link, useParams } from "react-router-dom";
import { Logo } from "../components/Logo";
import { Footer } from "../components/Footer";
import { DISCLAIMER } from "../config";

/**
 * Squelettes des pages légales. Les passages entre crochets sont À COMPLÉTER
 * (et à faire relire par un juriste) avant la mise en ligne.
 */
const PAGES: Record<string, { title: string; sections: [string, string][] }> = {
  "mentions-legales": {
    title: "Mentions légales",
    sections: [
      ["Éditeur", "[Raison sociale, forme juridique, capital, adresse du siège, RCS, numéro de TVA, directeur de la publication.]"],
      ["Hébergement", "[Hébergeur du site et de la base de données (Supabase, région UE) : nom, adresse.]"],
      ["Contact", "[Adresse email de contact.]"],
    ],
  },
  cgv: {
    title: "Conditions générales de vente",
    sections: [
      ["Objet", "HORMYX est un programme de bien-être numérique accessible par abonnement (mensuel ou annuel). Il ne constitue pas un avis médical."],
      ["Prix et paiement", "L'abonnement coûte 12,99 € TTC par mois, prélevé à la souscription puis chaque mois à la même date, par Stripe. Selon l'offre affichée au moment de la souscription : essai de 7 jours à 1 € TTC, puis 12,99 € TTC par mois sauf résiliation pendant l'essai ; ou formule annuelle, au prix affiché, prélevée à la souscription puis chaque année à la même date."],
      ["Compte", "Le compte est créé automatiquement à partir de l'adresse email saisie lors du paiement. La connexion se fait par un code à usage unique envoyé à cette adresse."],
      ["Durée et résiliation", "L'abonnement est sans engagement. Il peut être résilié à tout moment depuis le profil ; l'accès reste ouvert jusqu'à la fin de la période payée."],
      ["Pause", "Au lieu de résilier, l'abonnée peut mettre son abonnement en pause pendant un mois depuis le profil : aucun prélèvement pendant la pause, accès à l'app suspendu, données conservées. L'abonnement reprend automatiquement au bout d'un mois, ou plus tôt à sa demande."],
      ["Droit de rétractation", "Le contenu numérique étant fourni immédiatement, l'abonnée qui demande l'accès immédiat et reconnaît perdre son droit de rétractation (art. L221-28 du Code de la consommation) ne peut plus l'exercer une fois l'accès commencé. Cet accord est enregistré avec sa date, et confirmé par l'email de reçu de paiement."],
      ["Médiation", "[Coordonnées du médiateur de la consommation.]"],
    ],
  },
  confidentialite: {
    title: "Politique de confidentialité",
    sections: [
      ["Responsable du traitement", "[Raison sociale, adresse, contact DPO.]"],
      ["Données collectées", "Prénom, email, réponses au bilan, données d'utilisation de l'app, données de paiement (traitées par Stripe, jamais stockées par HORMYX)."],
      ["Hébergement", "Les données sont hébergées dans l'Union européenne et chiffrées."],
      [
        "Scan d'assiette",
        "Quand vous scannez un repas, la photo est envoyée, réduite et sans votre nom ni email, à Anthropic (fournisseur du modèle d'IA Claude, États-Unis) pour estimer les protéines. Elle n'est pas conservée par HORMYX ; seul le résultat que vous validez est enregistré. Transfert encadré par les clauses contractuelles types de la Commission européenne. [À compléter : durée de rétention côté fournisseur selon le contrat signé.]",
      ],
      [
        "Coach IA",
        "Quand vous posez une question au coach, votre question, les derniers échanges de la conversation et un résumé de votre profil (prénom, âge, situation du cycle, gênes, objectif, préférences alimentaires, plan HORMYX, moyennes de vos check-ins des 7 derniers jours, protéines et séances notées) sont envoyés, sans votre email, à Anthropic (fournisseur du modèle d'IA Claude, États-Unis) pour rédiger la réponse. HORMYX ne conserve pas la conversation sur ses serveurs : elle reste sur votre téléphone, et vous pouvez l'effacer à tout moment (elle est aussi effacée à la déconnexion). Seul un compteur de questions par jour est enregistré. Transfert encadré par les clauses contractuelles types de la Commission européenne. [À compléter : durée de rétention côté fournisseur selon le contrat signé.]",
      ],
      [
        "Rappels et emails",
        "Si vous activez le rappel quotidien, nous enregistrons l'heure choisie et, si vous acceptez les notifications, l'adresse technique de votre navigateur fournie par son service de notifications (Google, Apple, Mozilla ou Microsoft). La notification ne contient ni vos données de santé ni votre email. Sans notifications, le rappel est envoyé par email. Les emails d'accompagnement (premiers jours, relance, bilan du dimanche) sont envoyés par Resend (serveurs dans l'Union européenne) ; vous pouvez les arrêter depuis le profil ou par le lien présent dans chaque email. Nous gardons une trace des messages envoyés pour ne jamais vous envoyer deux fois le même.",
      ],
      [
        "Compteurs de fréquentation",
        "Pour mesurer la fréquentation du site, un compteur anonyme est augmenté d'une unité à certaines étapes (arrivée sur le site, bilan commencé, bilan terminé, écran de paiement). Aucun cookie, aucun identifiant, aucune donnée personnelle : seul le total par jour est enregistré.",
      ],
      [
        "Mesure du parcours",
        "Pour comprendre à quelle étape du bilan les visiteuses s'arrêtent, votre navigateur tire au sort un identifiant aléatoire, gardé sur votre appareil, sans lien avec votre nom, votre email ou un compte. Nous enregistrons seulement le nom des étapes atteintes (jamais vos réponses), la provenance de la visite (paramètres de campagne, site d'origine, application utilisée comme Instagram ou Facebook) et l'offre affichée. Ces statistiques restent internes à HORMYX et ne sont transmises à personne. [À compléter : durée de conservation, 13 mois maximum recommandés par la CNIL.]",
      ],
      [
        "Email laissé à la fin du bilan",
        "Si vous laissez votre email à la fin du bilan et acceptez d'être recontactée, nous vous envoyons un seul email pour retrouver votre plan (par Resend, serveurs dans l'Union européenne). Il ne contient aucune de vos réponses. Vous pouvez vous désinscrire en un clic. L'email n'est plus utilisé si vous vous abonnez. [À compléter : durée de conservation.]",
      ],
      [
        "Publicité (si vous l'acceptez)",
        "Si vous acceptez les cookies publicitaires, l'achat est aussi signalé à Meta par notre serveur (API Conversions) avec son montant, votre email haché (illisible) et les identifiants publicitaires de votre navigateur, pour mesurer l'efficacité de nos annonces. Aucune réponse au bilan, aucune donnée de santé n'est jamais transmise à Meta ni à aucune régie.",
      ],
      ["Vos droits", "Accès, rectification, effacement, portabilité, opposition. Export et suppression du compte disponibles depuis le profil. Réclamation possible auprès de la CNIL."],
    ],
  },
  "donnees-de-sante": {
    title: "Politique données de santé",
    sections: [
      ["Quelles données ?", "Situation du cycle, symptômes (bouffées de chaleur, sommeil, énergie, humeur), taille, poids, tour de taille."],
      ["Pourquoi ?", "Uniquement pour personnaliser votre programme (objectif protéines, niveau de séance, priorités) et vous montrer votre évolution."],
      ["Base légale", "Votre consentement explicite (article 9.2.a du RGPD), recueilli par une case dédiée lors du bilan. Vous pouvez le retirer à tout moment."],
      ["Scan d'assiette", "La photo d'un repas n'est pas une donnée de santé. Pour adapter le conseil, seuls votre repère de protéines par repas et vos préférences alimentaires (végétarienne, sans lactose, sans gluten) accompagnent la photo, sans votre nom ni email."],
      ["Coach IA", "Le coach utilise un résumé de vos données de santé (moyennes de vos check-ins, gênes, situation du cycle) pour adapter ses réponses, sur la base de votre consentement. Ce résumé et vos questions sont transmis au fournisseur d'IA uniquement pour rédiger la réponse, sans votre email. Le coach donne des conseils généraux de bien-être : il ne pose aucun diagnostic et ne remplace pas un avis médical."],
      ["Ce que nous ne faisons jamais", "Vendre vos données, les transmettre aux régies publicitaires (Meta, TikTok), les utiliser pour un diagnostic."],
      ["Hébergement et sécurité", "Hébergement dans l'Union européenne, chiffrement en transit et au repos. [Préciser si l'hébergeur est certifié HDS si requis.]"],
      ["Conservation", "[Durée de conservation après résiliation.] Suppression immédiate et définitive à la suppression du compte."],
    ],
  },
  cookies: {
    title: "Cookies",
    sections: [
      ["Mesure d'audience", "PostHog (hébergé en UE), déposé uniquement avec votre accord."],
      ["Publicité", "Meta Pixel et TikTok Pixel, déposés uniquement avec votre accord. Ils ne reçoivent jamais vos réponses au bilan."],
      ["Votre choix", "Vous pouvez modifier votre choix à tout moment via le lien « Cookies » en bas de page. Il est conservé 6 mois."],
    ],
  },
  contact: {
    title: "Contact",
    sections: [["Nous écrire", "[Adresse email de contact.] Nous répondons sous 48 h ouvrées."]],
  },
};

export default function Legal() {
  const { page = "" } = useParams();
  const content = PAGES[page];
  return (
    <>
      <header className="border-b border-line">
        <div className="mx-auto flex h-16 max-w-3xl items-center px-5">
          <Logo />
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-5 py-12">
        {content ? (
          <>
            <h1 className="text-[34px] font-extrabold">{content.title}</h1>
            <div className="mt-8 space-y-7">
              {content.sections.map(([h, t]) => (
                <section key={h}>
                  <h2 className="text-[20px] font-bold">{h}</h2>
                  <p className="mt-2 text-[17px] leading-relaxed text-muted">{t}</p>
                </section>
              ))}
            </div>
            <p className="mt-10 rounded-2xl bg-peach px-4 py-3 text-[15px] font-medium">{DISCLAIMER}</p>
          </>
        ) : (
          <>
            <h1 className="text-[30px] font-extrabold">Page introuvable</h1>
            <Link to="/" className="mt-4 inline-block font-semibold text-cta underline">
              Retour à l'accueil
            </Link>
          </>
        )}
      </main>
      <Footer />
    </>
  );
}
