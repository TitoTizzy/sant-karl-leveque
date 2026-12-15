# Plan de modernisation — Sant Karl Lévêque (SKL)

Plan établi avec Myrtho le 9 décembre 2026, question par question. Référence technique : le site En Avant (`TitoTizzy/en-avant`), sans le module Trivia.

## 1. Décisions validées

### Hébergement et domaine
- Le site quitte GitHub Pages pour **Vercel** : site statique HTML/CSS/JS vanilla + API serverless Node.js + **Supabase**, comme En Avant.
- Domaine **santkarlleveque.com**, à acheter chez **Squarespace**. En attendant, le site tourne sur l'adresse Vercel du projet.
- GitHub Pages reste en ligne tant que le domaine n'est pas branché.

### Back office
- Adresse : **santkarlleveque.com/admin**, sur le même domaine que le site public (et non un sous-domaine). La protection `host-guard` qui bloquait l'admin sur le domaine public est retirée.
- Back office responsive, installable comme une application (comme celui d'En Avant).
- Typographie : Inter uniquement (la serif de titres est réservée au site public).

### Comptes et droits
- **Modèle En Avant** : un super admin, puis des comptes avec des permissions accordées au cas par cas. Connexion par identifiant et mot de passe, puis **code PIN** pour les comptes du back office.
- **Écran des accès inspiré de la plateforme ComptaGuide**, et seulement pour cet écran :
  - choix de la personne ;
  - une ligne par permission (titre, explication, interrupteur) ;
  - interrupteur « Compte actif » ;
  - **motif du changement obligatoire** ;
  - **historique des 25 derniers changements** d'accès de la personne.

### Modules du back office (13)
1. Tableau de bord
2. Actualités (articles)
3. Événements
4. Galerie / Médias
5. Équipe / Organigramme
6. Newsletter
7. Statistiques (Google Analytics 4)
8. Notifications push aux administrateurs
9. Utilisateurs et permissions
10. Paramètres
11. Maintenance
12. Dons
13. Publications / Centre de documentation (PDF + lecteur animé)

Exclus : Trivia, Membres / Adhésions, Chatbot.

### Dons
- Trois moyens : **Stripe** (carte bancaire), **MonCash**, **NatCash**.
- MonCash et NatCash : paiement **automatique par API** une fois les comptes marchands ouverts par SKL. D'ici là : **« Bientôt disponible »** (pas de mode manuel).
- Stripe : compte probablement au nom de **SKL USA** (à confirmer). D'ici l'ouverture : **« Bientôt disponible »**.
- Chaque moyen de paiement s'active depuis Paramètres quand ses clés sont en place.

### Site public
- Repris d'En Avant : **newsletter**, **pages d'article détaillées + sitemap automatique**, **Google Analytics 4** (propriété à créer).
- Non repris : compte à rebours, vidéo d'accueil, notifications push aux visiteurs.
- Conservés de SKL : trilingue FR / HT / EN avec le sélecteur actuel, lecteur PDF animé, PWA hors connexion, centre documentaire, accessibilité WCAG 2.2 AA.
- Newsletter envoyée par Resend depuis **newsletter@santkarlleveque.com**, adresse sans boîte de réception (les réponses ne sont pas reçues). Chaque courriel indique comment contacter SKL et se désinscrire.

### Refonte visuelle
- **Identité SKL conservée** : couleurs (bleu marine, bleu, vert), logo.
- Mise en page plus moderne et plus institutionnelle, effets inspirés d'En Avant.
- Typographie : **Inter modernisée** pour le texte, les menus, les boutons et le back office ; **une serif sobre pour les grands titres** (titres de page, de section, citations). Trois candidates testées sur l'accueil avant choix : Source Serif 4, Newsreader, Libre Caslon. Polices auto-hébergées.

### Contenus
- Modifiables depuis le back office : **actualités, événements, galerie, publications PDF, équipe et organigramme**.
- Restent dans le code : textes des pages institutionnelles (mission, héritage, domaines, pages légales) et partenaires.
- Traduction : l'administrateur écrit en français ; un bouton remplit le kreyòl et l'anglais via **l'API Google Cloud Translation** ; relecture avant publication. Pas de widget de traduction sur le site public.

## 2. Phases de livraison

Une pull request par phase, avec un aperçu Vercel à valider avant de passer à la suivante.

| Phase | Contenu |
|---|---|
| 1. Socle | Passage à Vercel (`vercel.json`), structure API Node.js, schéma Supabase, retrait de `host-guard` |
| 2. Back office, accès | Connexion + PIN, interface responsive installable, écran des permissions (interrupteurs, motif, historique, Compte actif) |
| 3. Back office, contenus | Actualités, Événements, Galerie, Publications PDF, Équipe / Organigramme, traduction Google |
| 4. Refonte du site vitrine | Test des trois serifs, nouvelle mise en page, pages d'article, sitemap automatique, contenus lus depuis Supabase |
| 5. Newsletter | Inscription, désinscription, envoi depuis le back office via Resend |
| 6. Dons | Stripe + MonCash + NatCash (« Bientôt disponible »), réglages, module Dons |
| 7a. Pilotage | Tableau de bord, Paramètres (bandeau de maintenance, état des paiements), bilan de santé et réparations sûres |
| 7b. Pilotage | Statistiques GA4 et notifications push aux administrateurs (après création de la propriété GA4 et des clés) |
| 8. Domaine | santkarlleveque.com sur Vercel, vérification Resend, adresse canonique et sitemap |

## 3. Actions à faire par Myrtho (guidées pas à pas le moment venu)

- Créer le projet Supabase SKL et le projet Vercel (phase 1).
- Créer le compte Google Cloud et la clé Translation (phase 3).
- Configurer Resend (phase 5, après le domaine).
- Ouvrir les comptes Stripe (SKL USA), MonCash Business et NatCash marchand (phase 6, quand SKL est prêt).
- Créer la propriété GA4 (phase 7).
- Acheter santkarlleveque.com chez Squarespace (phase 8).
