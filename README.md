# SOKU

L'école, en mieux. SOKU réunit les cours, les devoirs, une IA tutrice, une banque d'épreuves, un espace parents avec annuaire de répétiteurs, et un chat inter-écoles — dans une seule application pensée pour les écoles.

## Stack

Next.js 16 (App Router) · TypeScript · Tailwind CSS v4 · Prisma + PostgreSQL · Auth.js (NextAuth v5) · Framer Motion (`motion`) · Google Gemini API (IA tutrice) · chat en polling (pas de dépendance externe pour l'instant)

## Démarrage

1. Copier `.env.example` vers `.env` et renseigner au minimum `DATABASE_URL` et `NEXTAUTH_SECRET` (`openssl rand -base64 32`).
2. Installer les dépendances :

```bash
npm install
```

3. Appliquer le schéma de base de données :

```bash
npm run db:migrate
```

4. Peupler des données de démo (5 rôles : admin, enseignant, élèves, parent, répétiteur — mot de passe `password123`) :

```bash
npx prisma db seed
```

5. Lancer le serveur de développement :

```bash
npm run dev
```

Ouvrir [http://localhost:3000](http://localhost:3000).

## Recréer une base de données (nouveau projet Supabase)

1. Créer un projet sur supabase.com, puis dans **Connect** récupérer :
   - `DATABASE_URL` = *Transaction pooler* (port 6543), en ajoutant `?pgbouncer=true` à la fin
   - `DIRECT_URL` = *Session pooler* (port 5432)
2. Dans **Project Settings > Data API / API Keys** : `SUPABASE_URL` et `SUPABASE_SERVICE_ROLE_KEY`.
3. Dans **Storage**, créer un bucket **public** nommé `soku-uploads`.
4. Mettre ces 4 variables dans `.env` en local et dans Vercel (*Settings > Environment Variables*).
5. Créer les tables : `npm run db:migrate`. Sur Vercel, c'est fait automatiquement à chaque déploiement (script `vercel-build`) — il suffit de redéployer.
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

## Feuille de route

Voir le plan de projet pour le détail des phases (fondations → cœur Classroom → espace parents/répétiteurs → IA tutrice → banque d'épreuves → chat social → gamification → durcissement).
