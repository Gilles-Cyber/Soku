# SOKU

L'école, en mieux. SOKU réunit **la pédagogie** (cours, devoirs, IA tutrice, banque d'épreuves, espace parents avec annuaire de répétiteurs, chat inter-écoles, gamification) et **la gestion d'établissement** (élèves, notes et bulletins, présences, discipline, emplois du temps, frais de scolarité, portail parents, cartes scolaires) — dans une seule application pensée pour les collèges et lycées du Cameroun.

## Gestion d'établissement

| Module | Ce qu'il fait | Où |
|---|---|---|
| Années & structure | Années scolaires (une seule active), niveaux 6e → Tle avec série, classes (professeur principal, capacité), matières (code, groupe), coefficient et enseignant par classe, 3 trimestres × 2 séquences avec dates et verrouillage | `/gestion/structure`, `/gestion/classes` |
| Élèves & inscriptions | Matricule automatique unique par école (préfixe configurable), identité, photo (image ≤ 2 Mo), parents/tuteurs (téléphone normalisé +237, WhatsApp), inscription annuelle, transfert, réinscriptions en lot avec suggestion de passage, import CSV avec rapport de validation, export CSV | `/gestion/eleves` |
| Notes & bulletins | Grille de saisie au clavier (/20, décimales, ABS, NC) avec enregistrement automatique, bulletins A4 de toute la classe (une page par élève), rangs, statistiques, appréciations, absences, discipline, conseil de classe (Admis / Redouble / Exclu / Admis sous réserve) | `/gestion/notes`, `/gestion/bulletins` |
| Présences | Appel par classe (présent / absent / retard / excusé, en heures), justification, élèves les plus absents, lien WhatsApp vers le parent | `/gestion/presences` |
| Discipline | Avertissement, blâme, retenue/consigne, exclusion temporaire (dates), exclusion définitive ; motif et décideur, visibles des parents | `/gestion/discipline` |
| Emplois du temps | Grille hebdomadaire par classe, détection des conflits d'enseignants, vue personnelle de l'enseignant, impression | `/gestion/emploi-du-temps` |
| Frais de scolarité | Grille par niveau et par année (inscription, APEE, tranches 1/2/3, tenue, autre) avec échéances, remises et bourses (montant ou %), encaissements (espèces, MTN MoMo, Orange Money, virement) imputés automatiquement aux échéances les plus anciennes, reçu numéroté imprimable, annulation tracée, débiteurs et relance WhatsApp, caisse du jour, taux de recouvrement | `/finances` |
| Communication | Annonces à tout l'établissement ou à une classe (affichées sur le portail parent), écran « Préparer les messages WhatsApp » (liens wa.me préremplis, aucune API payante) | `/gestion/communication` |
| Portail parents | Parent connecté : enfants liés (bulletins, notes, absences, discipline, emploi du temps, frais et reçus, annonces). Sans compte : lien personnel `/p/<jeton>` pour un seul enfant, en lecture seule, non indexé, régénérable par l'établissement | `/mes-enfants`, `/p/<jeton>` |
| Cartes scolaires | Cartes imprimables (photo, matricule, classe, année, établissement) avec QR code vers `/verify/<jeton>`, qui n'affiche que le nom, la classe, la photo et l'inscription de l'année | `/imprimer/cartes/<classe>` |
| Tableau de bord | Effectifs par classe et par sexe, nouvelles inscriptions, recouvrement et encaissements du mois, impayés, moyennes par classe de la dernière séquence, élèves les plus absents, actions rapides | `/dashboard` |
| Personnel | Personnel avec rôles, matières et classes ; création de comptes avec mot de passe temporaire affiché une seule fois (changement demandé à la connexion) ; réinitialisation | `/gestion/personnel` |
| Abonnement | Découverte (gratuit, ≤ 60 élèves), Établissement (25 000 FCFA/mois, ≤ 600), Grand établissement (60 000 FCFA/mois, illimité) ; limite appliquée côté serveur à l'inscription ; paiement via SasPay | `/gestion/abonnement` |

Les libellés « Trimestre » / « Séquence », le préfixe des matricules, le barème d'appréciations et l'en-tête des documents se règlent dans `/gestion/parametres` (établissements anglophones : « Term », « Sequence », etc.).

### Rôles et permissions

| Rôle | Accès |
|---|---|
| `SCHOOL_ADMIN` (direction) | Tout, y compris la modification d'une séquence verrouillée |
| `SECRETARY` (secrétariat) | Élèves, inscriptions, classes, présences, discipline, communication, impression des bulletins |
| `ACCOUNTANT` (économe / intendant) | Frais, remises, encaissements, reçus, débiteurs, caisse, rapports financiers |
| `TEACHER` | Notes et appel **uniquement** pour ses classes et matières affectées, son emploi du temps, + fonctions pédagogiques existantes |
| `PARENT` | Lecture seule des enfants liés |
| `STUDENT` | Lecture seule de ses notes, bulletins et emploi du temps (`/mon-espace`) |

Chaque action serveur et chaque route revérifie le rôle **et** l'établissement en relisant l'utilisateur en base (`requireSchoolMember`, `src/lib/school/member.ts`) : un JWT périmé ne suffit pas. Toutes les tables de gestion portent un `schoolId` et toutes les requêtes en sont filtrées.

## Stack

Next.js 16 (App Router) · TypeScript · Tailwind CSS v4 · Prisma + PostgreSQL · Auth.js (NextAuth v5) · Framer Motion (`motion`) · Google Gemini API (IA tutrice) · chat en polling (pas de dépendance externe pour l'instant)

## Démarrage

1. Copier `.env.example` vers `.env` et renseigner au minimum `DATABASE_URL` et `NEXTAUTH_SECRET` (`openssl rand -base64 32`).
   Base locale au choix (ne jamais pointer le développement ni les tests sur la base de production) :
   - **Docker** : `docker compose up -d` (PostgreSQL 16 sur le port 5432, utilisateur, mot de passe et base `soku`) ; URL `postgresql://soku:soku@localhost:5432/soku`.
   - **Sans Docker (PGlite)** : `npm run db:pglite` dans un terminal séparé (PostgreSQL en WebAssembly, données dans `.pglite/`, ignoré par git) ; URL
     `postgresql://postgres:postgres@127.0.0.1:5433/postgres?sslmode=disable&connection_limit=1&pgbouncer=true`
     (`connection_limit=1` et `pgbouncer=true` sont nécessaires : PGlite n'accepte qu'une session et pas de requêtes préparées partagées). `prisma migrate deploy` fonctionne ; `prisma migrate dev` non (utiliser `prisma migrate diff` avec une seconde instance PGlite comme base fantôme).
2. Installer les dépendances :

```bash
npm install
```

3. Appliquer le schéma de base de données :

```bash
npm run db:migrate
```

4. Peupler des données de démo (mot de passe `password123` pour tous les comptes) :

```bash
npx prisma db seed
```

   En plus des comptes historiques, le seed crée l'année 2026-2027 active, 4 classes (6e A, 4e B, 2nde C, Tle D) de 25 élèves, matières, coefficients et enseignants, notes des séquences 1 à 3, appels, sanctions, grilles de frais et paiements partiels, emploi du temps, annonces, et un second établissement (`admin2@soku.demo`) pour vérifier le cloisonnement. Il est idempotent (ne refait rien si l'année 2026-2027 existe).

5. Lancer le serveur de développement :

```bash
npm run dev
```

Ouvrir [http://localhost:3000](http://localhost:3000).

6. Tests (notes, frais, matricules, téléphones, signature des webhooks, permissions inter-établissements sur la base locale) :

```bash
npm test
```

   Les tests de permissions écrivent dans la base pointée par `DATABASE_URL` : uniquement une base locale.

## Variables d'environnement

| Variable | Rôle |
|---|---|
| `DATABASE_URL`, `DIRECT_URL` | PostgreSQL (runtime / migrations) |
| `NEXTAUTH_SECRET`, `NEXTAUTH_URL` | Auth.js |
| `APP_URL` | URL publique (liens de retour de paiement, QR des cartes). À définir en production |
| `GEMINI_API_KEY` | IA tutrice |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Stockage des fichiers (photos d'élèves, logo, épreuves) — bucket `soku-uploads` |
| `CRON_SECRET` | Tâche planifiée Vercel |
| `SASPAY_SECRET_KEY`, `SASPAY_WEBHOOK_SECRET`, `SASPAY_ENV` | Paiement des abonnements (voir ci-dessous) |
| `BILLING_ALLOW_TEST_MODE` | `true` autorise le « Mode test » de paiement en production — à laisser à `false` sur le site réel |

## Paiements via SasPay

L'abonnement SaaS des établissements est payé via [SasPay](https://saspay.me) (Mobile Money, carte). Les **frais de scolarité** (pension) des élèves, eux, restent enregistrés manuellement par l'économat.

- Code : `src/lib/billing/` (offres, fournisseur `SasPayProvider`, `TestProvider`, vérification de signature, activation) et `src/app/api/billing/webhook/route.ts`.
- Création : `POST /checkout-sessions/` (montant de l'offre en XAF, email et nom réels de l'administrateur, référence interne en métadonnées). L'identifiant de session et notre référence sont stockés dans `SubscriptionPayment`.
- Activation : **uniquement** après confirmation côté serveur par `GET /checkout-sessions/{id}/status/` (statut payé, devise XAF, montant égal au prix de l'offre, montants `charged` / `net_amount` contrôlés). Idempotente par identifiant de session : un même paiement ne prolonge l'offre qu'une fois.
- Page de retour `/gestion/abonnement/retour` : revérifie le statut réel auprès de SasPay avant d'afficher quoi que ce soit.
- Webhooks : signature `X-Webhook-Signature` = HMAC-SHA256 hexadécimal de `${X-Webhook-Timestamp}.${corps brut}`, comparée en temps constant ; horodatage refusé au-delà de 300 s ; le webhook ne fait que déclencher la revérification serveur et répond 2xx rapidement (SasPay réessaie jusqu'à 5 fois).

### Tester en sandbox

1. Créer un compte sur le tableau de bord SasPay et récupérer la clé `sk_test_…`.
2. Dans `.env` : `SASPAY_SECRET_KEY="sk_test_…"`, `SASPAY_ENV="sandbox"`, `SASPAY_WEBHOOK_SECRET` (copié depuis le tableau de bord), `APP_URL` = URL publique de l'application (un tunnel HTTPS en local).
3. Dans le tableau de bord SasPay > **Webhooks** : URL `https://<votre-domaine>/api/billing/webhook`, événements `transaction.success`, `transaction.failed`, `transaction.cancelled`.
4. Se connecter en direction, ouvrir **Abonnement**, choisir une offre et payer avec les moyens de test de la sandbox.

Sans clés SasPay, l'écran affiche « **Mode test — aucun paiement réel** » et l'offre s'active par simple confirmation (développement uniquement, ou production avec `BILLING_ALLOW_TEST_MODE=true`).

## Déploiement

Vercel + Supabase comme aujourd'hui : `vercel-build` génère le client Prisma, applique les migrations (`prisma migrate deploy`, dont `gestion_etablissement`) **uniquement pour un déploiement de production** (`VERCEL_ENV=production`), puis construit. Les prévisualisations de pull request ne modifient jamais la base. Ajouter les nouvelles variables (`APP_URL`, `SASPAY_*`) dans Vercel. Les actions serveur acceptent jusqu'à ~2 Mo (envoi de photos, `next.config.ts`).

## À vérifier avant la mise en production

- [ ] Sauvegarde de la base de production **avant** `prisma migrate deploy` (nouvelle migration `gestion_etablissement` : nouvelles tables, nouveaux rôles, colonnes ajoutées à `School` et `User`).
- [ ] `BILLING_ALLOW_TEST_MODE` absent ou `false` ; `SASPAY_ENV="live"` avec une clé `sk_live_…` ; `SASPAY_WEBHOOK_SECRET` défini ; webhook configuré dans le tableau de bord SasPay.
- [ ] Un paiement réel de bout en bout (petit montant) : session créée, retour, statut vérifié, offre prolongée une seule fois même si le webhook est rejoué.
- [ ] `APP_URL` défini sur le domaine de production (sinon les liens de retour et les QR utilisent l'en-tête Host).
- [ ] Photos d'élèves : le bucket `soku-uploads` est **public** ; les URL sont non devinables mais accessibles à qui les possède. Envisager un bucket privé + URL signées si l'établissement l'exige (données de mineurs).
- [ ] Liens parents `/p/<jeton>` et cartes `/verify/<jeton>` : non indexés et jetons de 32 octets, mais sans limitation de débit ; à surveiller dans les journaux.
- [ ] Mentions légales / consentement des familles pour le traitement des données des élèves (loi camerounaise de 2024 sur la protection des données à caractère personnel — à faire valider par un juriste).
- [ ] Rendu d'impression des bulletins, reçus et cartes sur les imprimantes réelles de l'établissement (A4, marges 10 mm).
- [ ] Numéros de téléphone : le seed utilise des numéros fictifs ; ne jamais lancer le seed sur la base de production.

## Recréer une base de données (nouveau projet Supabase)

1. Créer un projet sur supabase.com, puis dans **Connect** récupérer :
   - `DATABASE_URL` = *Transaction pooler* (port 6543), en ajoutant `?pgbouncer=true` à la fin
   - `DIRECT_URL` = *Session pooler* (port 5432)
2. Dans **Project Settings > Data API / API Keys** : `SUPABASE_URL` et `SUPABASE_SERVICE_ROLE_KEY`.
3. Dans **Storage**, créer un bucket **public** nommé `soku-uploads`.
4. Mettre ces 4 variables dans `.env` en local et dans Vercel (*Settings > Environment Variables*).
5. Créer les tables : `npm run db:migrate`. Sur Vercel, c'est fait automatiquement à chaque déploiement de production (script `vercel-build`) — il suffit de redéployer la production.
6. Ajouter `CRON_SECRET` dans Vercel (`openssl rand -base64 32`) : une tâche planifiée quotidienne (`vercel.json` → `/api/cron/keep-alive`) fait une requête légère à la base pour que Supabase ne remette pas le projet en pause.
7. (Optionnel) Comptes de démo : `npm run db:seed`, lancé une fois en local avec le `.env` pointant sur la nouvelle base.

## Comptes de démo

| Rôle | Email | Mot de passe |
|---|---|---|
| Admin d'école | admin@soku.demo | password123 |
| Enseignant | prof.math@soku.demo | password123 |
| Élève | eleve1@soku.demo | password123 |
| Parent | parent@soku.demo | password123 |
| Répétiteur | tuteur@soku.demo | password123 |
| Économe | econome@soku.demo | password123 |
| Secrétariat | secretariat@soku.demo | password123 |
| Enseignants (gestion) | prof.francais, prof.anglais, prof.histoire, prof.physique, prof.svt, prof.philo, prof.eps (@soku.demo) | password123 |
| Direction d'un 2e établissement | admin2@soku.demo | password123 |

L'élève `eleve1@soku.demo` est relié à une fiche de Tle D, et le parent `parent@soku.demo` à cette même fiche.

## Feuille de route

Voir le plan de projet pour le détail des phases (fondations → cœur Classroom → espace parents/répétiteurs → IA tutrice → banque d'épreuves → chat social → gamification → durcissement).
