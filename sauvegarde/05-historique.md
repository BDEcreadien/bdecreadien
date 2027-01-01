# Historique

Ordre chronologique inverse (plus récent en haut).

Consulter `git log --oneline` pour l'historique commit exact.

## 2027-01-01 : Trésorerie, analyses, contrôle et bilans

- `js/admin/tresorerie-plus.js` : onglets Analyses et Contrôle (anomalies + comparaison avec un relevé bancaire CSV lu dans le navigateur, jamais envoyé), bilans PDF, création de l'événement saisi dans une transaction
- Corrigé : dates décalées d'un jour (`toISOString` en heure de Paris) dans la période et le solde ; « Ajouter un récurrent » enregistrait une transaction normale
- Les récurrents ne sont pas comptés dans le solde (signalé dans Contrôle)
- Ne jamais mettre un relevé bancaire dans le dépôt (public)

## 2027-01-01 : Trésorerie v2 activée

- La carte « Finances » de l'admin ouvre désormais `/finances-v2` (page autonome avec sidebar, 8 sections)
- L'ancienne section finances retirée de `admin.html`, `js/admin/finances.js` n'est plus chargé
- `boot.js` : la carte est trouvée par `id="page-card-finances"` (plus par onclick)
- Bouton « Retour admin » dans la sidebar de finances-v2

## 2026-12-30 : admin v2 devient l'admin

- `admin.html` est désormais l'ancienne version v2 (modules `js/admin/*.js`). Plus de double saisie des changements
- L'ancien admin est gardé en secours dans `admin-ancien.html` (noindex), à supprimer après quelques semaines sans problème
- `/admin-v2` redirige vers `/admin`

## 2026-12-08 — Détail des scans de QR codes

- Migration 085 (appliquée) : table `qr_scans` (date, appareil, ville approximative, identifiant aléatoire du téléphone via le cookie `qrv`, aucune adresse IP), remplie par `qr_resoudre`
- Bouton « Détails » sur chaque QR code (`js/admin/qr.js`). Les scans d'avant le 08/12 ne sont comptés que dans le total
- QR codes et scans réservés au bureau et aux admins (`est_bureau()`), plus au rôle « membre »

- Photos de classe : pages `/photos` et `/photos-bureau`, `api/photos-commande` et `photos-verifier` supprimés (dépôt sur un Drive). Tables `photos_*` et bucket `photos-classes` conservés

## 2026-12-08 — Page « Merci de ta commande » (carte du merch)

- `merci.html` (adresse `/merci`, noindex) : photo `assets/merci-commande.webp`, décor inspiré de l'en-tête de la boutique (fond sombre, halos, anneaux, sans les produits), bouton dégradé. La boutique n'a pas été modifiée
- Destination à mettre sur le QR `merch` (admin > QR codes) : `https://bdecreadien.fr/merci`

## 2026-12-08 — Boutique : case Carte et envoi aux commandes prêtes

- SQL 083 (appliquée) : `boutique_commandes.carte_at / carte_par` ; colonne « Carte » dans Préparation, commandes de plus de 53 € grisées
- La case Carte remplace le statut par article : elle seule compte les commandes prêtes (`emballe_at` n'est plus utilisé)
- Onglet Commandes : « Livraison → Récupérable » remplacé par « Cartes cochées → Récupérable » (mail seulement aux commandes cochées)
- Avis après remise : SQL 084, page `avis.html`, résultats dans Analytiques. Envoi **actif** depuis le 2026-12-08 (nouveau design validé) : fonction `avis-boutique` (`--no-verify-jwt`), pg_cron toutes les 10 min

## 2026-12-07 — QR codes dynamiques multiples + fiches de préparation

- `/qr/<lien>` : table `qr_codes` + fonction `qr_resoudre` (migrations 081, 082), `functions/qr/[slug].js`, admin `js/admin/qr.js` (lien choisi, logo, export PNG/SVG/PDF)
- Ancienne cause de panne : `bde_config` illisible en anonyme, et cdnjs bloqué par la CSP (`_headers`)
- Fiches PDF : une page = un rendu séparé, hauteurs avec marges (avant, des commandes étaient tronquées)

## 2026-12-06 — Boutique : préparation des commandes (tableau partagé + fiches compactes)

- Onglet « Préparation » (Récap & stock) dans `admin.html` et admin v2 : une ligne par article, cochée par l'équipe, synchronisée en direct (Supabase Realtime)
- Migration `080_boutique_preparation.sql` (appliquée) : `boutique_items.emballe_at` / `emballe_par` + table ajoutée à `supabase_realtime`
- Code partagé dans `js/admin/boutique-prepa.js` (fiches PDF comprises : 2 commandes par ligne, sans écocup, sans les commandes déjà validées)

## 2026-11-26 — Dates de la boutique réglables, bandeau admin supprimé

- Ouverture et fermeture dans admin v2 > Merchandising (`bde_parametres` : `boutique_ouverture`, `boutique_fermeture`, écriture admin). Sans date d'ouverture : fermée
- `js/boutique-dates.js` lu par `boutique.html`, `boutique-preview.html`, `boutique-merci.html` ; plus de date en dur, les liens pointent vers la preview qui redirige
- Tableau de bord : carte billets seulement si billetterie active avec billets confirmés, carte commandes seulement si boutique ouverte ; "À traiter" inchangé
- Bandeau du haut masqué sur ordinateur (conservé sur mobile pour le menu)

## 2026-11-30 — Rapprochement des paiements HelloAsso

- `helloasso-webhook` (déployée, `--no-verify-jwt`) : un paiement fait directement sur la page d'une campagne n'est plus rapproché d'une autre inscription au même e-mail
- Le paiement direct de la photo de classe a été essayé puis annulé à la demande (formulaire du site rétabli, colonne `paiement_direct` supprimée)
- Constat : l'écriture automatique dans `transactions` par le webhook échoue toujours (colonnes `type` et `date_operation` inexistantes). Rien n'est ajouté à la trésorerie, et ce n'est pas souhaité

## 2026-12-01 — Photos de classe (aperçus et commande en ligne)

- Pages `photos.html` (étudiants connectés : dossiers année > classe > photos filigranées, sélection, paiement) et `photos-bureau.html` (bureau : import du dossier "PHOTO 26_27", photos, commandes, À imprimer)
- SQL 075 (appliquée) : bucket privé `photos-classes`, tables `photos_classes`, `photos_commandes`, `photos_commande_items`, fonctions `photos_prix` (1 = 3 €, 2 = 5 €, puis 1,50 € la photo), `photos_commander`, `photos_statut`
- `functions/api/photos-commande.js` : prix calculé en base, paiement HelloAsso Checkout ; `helloasso-webhook` (déployée, `--no-verify-jwt`) relie le paiement à la commande par `checkoutIntentId` (les métadonnées ne reviennent pas) et envoie le mail de confirmation
- Les aperçus sont filigranés dans le navigateur au moment de l'import ; les originaux restent chez le bureau (livraison papier, pas de numérique)
- SQL 076 (appliquée) : `photos_commande_items.quantite` ; `photos_commander(p_items jsonb)` remplace la version à liste d'identifiants. Plusieurs exemplaires d'une même photo (max 10 par photo, 30 par commande), chaque exemplaire compte pour le prix
- Protection des aperçus (`photos.html`) : filigrane dessiné dans l'image à l'import, l'année scolaire (« Année 2026/2027 ») est dessinée dans l'image avec le filigrane, à l'import (`photos-bureau.html`, case « Remplacer les photos déjà en ligne » pour refaire un import), pas de clic droit, glisser, Cmd/Ctrl+S ni impression. Une capture d'écran ne peut pas être bloquée par un site
- `photos.html` : l'en-tête et les dossiers d'année montrent de vraies photos tirées au hasard (pictogrammes pour les visiteurs non connectés). `photos-bureau.html` : bouton « Ajouter l'année sur ces photos » (redessine l'année sur les aperçus déjà en ligne) ; les chemins se terminant par `-a.jpg` ont déjà l'année
- SQL 077 (appliquée) : `photos_commander` sans table temporaire ni DELETE. L'API Supabase refuse tout DELETE/UPDATE sans WHERE (« DELETE requires a WHERE clause ») et cette protection ne se reproduit pas en test SQL : toujours mettre un WHERE
- Paiements : `_shared/photos.ts` valide une commande (mail compris). Appelé par `helloasso-webhook`, par la fonction `photos-verifier` (pages du site, `GET checkout-intents` chez HelloAsso) et par `helloasso-sync` (toutes les heures). Toutes déployées avec `--no-verify-jwt`
- `photos-bureau.html` : « À imprimer » (vignette, exemplaires, destinataires) et « Suivi des commandes » (tableau, recherche, exports CSV, bouton « Vérifier les paiements »)
- `_redirects` : `/calendrier` et `/calendrier-bureau` redirigés vers l'accueil (une copie restait servie par le cache)
- SQL 078 (appliquée) : vue `photos_suivi` (qui a commandé quoi, une ligne par photo), à ouvrir dans le Table Editor de Supabase
- SQL 079 (appliquée) : `faire_backup_hebdo` réparée (échouait chaque dimanche depuis le 27/08 : table `dispos_bureau` supprimée, tables vides donnant NULL). Ajout des tables photos. Sauvegarde faite le 06/12
- `photos-verifier` en mode audit pour le bureau : confirme chez HelloAsso les commandes déjà payées et signale les anomalies sur `photos-bureau.html`
- `/photos?demo=1` (bureau uniquement) : fausses photos pour voir le rendu, paiement désactivé
- Dossier "année" (1A, 2A...) affiché "1ère année", "2ème année"... (voir `libelleAnnee` dans `photos.html`)

## 2026-12-01 — Calendrier de l'Avent retiré

- Pas de version en ligne : `calendrier.html`, `calendrier-bureau.html`, `js/avent.js`, `css/avent.css`, `functions/api/avent-mail.js` supprimés (récupérables via git, commit `ee3ac8c`)
- Restent en base, inutilisés : tables `avent_inscriptions` (1 ligne) et `avent_cases`, fonctions `avent_*` (SQL 073)

## 2026-11-29 — Mails de production renvoyés

- 249 commandes : mail « Production lancée » envoyé via un bouton temporaire, supprimé ensuite
- Leur `updated_at` (date affichée en boutique) est celle du renvoi. La base force `updated_at = now()` à chaque modification (trigger `boutique_set_numero`)
- `/api/boutique-email-etape` protégé : jeton d'un membre du bureau (`bureau` ou rôle `admin`) obligatoire. Seul `payee` sans `force` reste ouvert (webhook et synchro HelloAsso), une fois par commande payée. Côté admin : passer par `btqaEnvoyerMailEtape`

## 2026-11-28 — Alertes internes réservées au bureau

- Edge function `notify-bde` (annonce à modérer, feedback, adhésion) : destinataires = `bureau = true` ou rôle `admin`, au lieu de tous les rôles `membre` et `admin`
- Déployée avec `supabase functions deploy notify-bde` (le push git ne la déploie pas)

## 2026-11-26 — Trésorerie : Événements, retour au fonctionnement d'`admin?page=finances`

- `finances-v2.html` : liste prévu / réel avec validation ; formulaire avec recettes et dépenses à cocher sur la période, montants partiels pour les recettes partagées
- Liaison : `transactions.finance_evenement_id` + `finance_evenements.tx_montants_partiels` (remplace les entrées ci-dessous sur la liaison par texte ; `transactions.evenement` n'est plus qu'un repli)
- La page de détail et le sélecteur de transactions séparé sont supprimés

## 2026-11-26 — Trésorerie : Événements filtrés par période

- La liste et ses totaux suivent le sélecteur de période ; changer de période ramène à la liste

## 2026-11-26 — Boutique : le passage en masse envoie les e-mails

- `btqaBulk` (`js/admin/boutique.js` et `admin.html`) : envoi un par un via `/api/boutique-email-etape`, avec progression
- Une commande dont l'envoi échoue garde son ancien statut (recliquer pour réessayer) ; arrêt après 5 échecs de suite

## 2026-11-26 — Trésorerie : refonte des Événements

- `finances-v2.html` : liste en cartes (à venir / passés), page de détail avec réel vs prévu, ajout et retrait de transactions sur place ; le formulaire ne sert qu'à créer ou modifier
- Liaison par texte : `transactions.evenement` = titre de l'événement. Titres uniques, les transactions suivent un renommage
- Graphique "Évolution du solde" : rond gris sur chaque mois de la période sélectionnée

## 2026-11-26 — Admin v2 : vue d'ensemble en tableau de bord

- Nouveau module `js/admin/dashboard.js` : hero, compte à rebours, chiffres clés, fréquentation 30 j, à traiter, événements, raccourcis
- Données : RPC `bde_stats` et `analytics_stats`, tables `evenements`, `billetterie_inscriptions`, `boutique_commandes`
- Les steps hors `#screen-app` le masquent (`showStep`) ; il doit être remis en `display:block` (masqué par défaut en CSS)

## 2026-07-10 — Système de partials (`_includes/`)

- Création de `_includes/nav.html`, `_includes/footer.html`, `_includes/scripts-public.html`
- Script `build.js` idempotent qui remplace le contenu entre `<!-- @include X @start -->` et `<!-- @include X @end -->`
- `package.json` avec `npm run build`
- Marqueurs ajoutés dans 10 pages HTML (nav partout, footer + scripts sur pages publiques)
- Documentation dans `_includes/README.md`
- **À configurer côté Cloudflare Pages** : Build command = `node build.js`

## 2026-07-07 — Refonte profil + fix chargements

- `profil.html` réécrit avec le même design que `bde.html` (hero gradient, tabs, cards, chips)
- Système d'onglets sur profil : Aperçu / Mes annonces / Mes événements / Paramètres
- Deep-link via `#hash`
- CTA "Espace BDE" (membres+) directement dans l'aperçu
- Section "Rejoindre le BDE" (étudiants only) dans l'aperçu
- Feedback form dans l'aperçu
- Paramètres regroupe : infos perso, notifications toggles, mot de passe, déconnexion
- Fix `bde.html` : toutes les queries Supabase déstructurent `error`, `loadAll` catch les erreurs et affiche le message dans le panel concerné (plus de chargement infini)

## 2026-07-07 — Refonte espace BDE unifié

- `bde.html` réécrit de zéro avec design cohérent avec le site public (hero gradient, tabs pill, cards avec ombres douces, palette --violet/--orange/--gradient)
- Système d'onglets : Aperçu / Annonces / Feedbacks / Inscriptions / Annuaire + Demandes/Membres/Contenu (admin)
- Sous-onglets sur annonces (pending/published/rejected/sold)
- Deep-link via `#hash` (bde.html#annonces, bde.html#utilisateurs, etc.)
- `admin-annonces.html` et `admin-utilisateurs.html` deviennent de simples redirections vers `bde.html#annonces` / `#utilisateurs`
- Aperçu : KPI grid (annonces à valider, publiées, feedbacks, étudiants, demandes) + quick actions

## 2026-07-07 — Admin phase 2

- **SQL 008** : `annonces.modere_par` + `modere_at`, `profils.banni_jusqu_a`
- `admin-annonces.html` : trace qui/quand pour chaque modération (silencieux)
- `admin-utilisateurs.html` : boutons **Bannir** (prompt jours, 0 = permanent) et **Supprimer** (confirmation), affichage badge "Banni jusqu'au…"
- `annonces-nouvelle.html` : écran "Publication suspendue" si l'utilisateur est banni

## 2026-07-07 — Membre BDE phase 2

- **SQL 007** : `reponse`, `repondu_par`, `repondu_at` sur `feedbacks`
- `bde.html` : bouton "Répondre" sur feedbacks, réponse visible ensuite dans le message
- `bde.html` : nouvelle card "Inscriptions aux événements" (groupé par event, avec liste des inscrits + export CSV)
- `bde.html` : nouvelle card "Annuaire des étudiants" (recherche par nom/email/année)
- `annonces-nouvelle.html` : publication directe pour membre BDE / admin (skip modération)
- CSS : status-chip pour rôles etudiant/membre/admin

## 2026-07-07 — Étudiant phase 2

- **SQL 006** : statut `sold` sur annonces, `motif_refus` sur annonces, `email_bde_enabled` + `notif_push` sur profils
- `profil.html` : bouton "Vendue" sur mes annonces published, affichage motif refus si rejected, section Notifications avec toggles push+email, section Historique (membre depuis, annonces vendues, événements totaux)
- `admin-annonces.html` : accès rôle `membre` (au lieu de `admin`), prompt pour motif de refus au rejet

## 2026-07-06 — Espace BDE + demandes d'adhésion + token GitHub partagé

- **SQL 004** : table `demandes_membre_bde` + policies remplacent `responsable` par `membre`
- **SQL 005** : table `bde_config` pour partager le token GitHub
- **Nouveau `bde.html`** : dashboard unifié membres/admins
- **Nouveau `profil.html` enrichi** : avatar, "Rejoindre le BDE", stats, feedback
- **Nouveau `annonces-nouvelle.html`** : formulaire dépôt avec upload compressé
- **Nouveau `admin-annonces.html`** : modération pending/published/rejected
- **Nouveau `admin-utilisateurs.html`** : gestion des rôles
- **`admin.html` modernisé** : auth Supabase (membre+) + token GitHub auto depuis `bde_config`
- Hiérarchie rôles simplifiée à 3 niveaux : `etudiant → membre → admin`
- Bouton "Je viens" sur `agenda.html` avec inscription Supabase
- CTA "+ Publier une annonce" remplace les mailto sur `annonces.html`
- Nav chip : lien "BDE" gradient pour membres+, prénom cliquable → profil

## 2026-07-05 — Auth Supabase + emails Brevo

- **SQL 001-003** : profils, annonces, avatars/événements/feedbacks
- **SMTP Brevo** configuré (7 templates HTML brandés BDE)
- Bouton "Retour à l'accueil" écran succès inscription
- Message d'erreur "email non confirmé" spécifique
- Correction : `.maybeSingle()` au lieu de `.single()` pour éviter 406 sur profil orphelin
- Fix : nav "Connexion" redesigné (gradient), phone obligatoire, "Mot de passe" tab retirée

## Sessions précédentes (pré-Supabase)

- Carte fidélité redesignée : format credit-card, QR code centré
- Archivage nightly des événements passés via GitHub Actions
- OneSignal notifications push configuré
- Base du site public (index/agenda/etc.) et admin.html legacy avec GitHub PAT
