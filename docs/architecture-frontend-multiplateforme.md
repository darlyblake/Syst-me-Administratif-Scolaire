# Architecture frontend multi-plateforme

## Objectif

Faire évoluer l'application existante vers trois modes d'accès — Web, application de bureau (Windows) et Android — en conservant une seule logique métier, une seule identité visuelle et le même projet Supabase.

La version Web actuelle doit continuer à fonctionner pendant la migration. Aucun changement de configuration ne doit imposer une exportation statique globale de Next.js tant que les routes serveur et les pages dynamiques n'ont pas été isolées.

## État constaté dans le dépôt

- Next.js 15 utilise actuellement `output: 'standalone'`.
- La configuration Capacitor pointe vers `out`.
- Electron charge également le dossier `out` via `electron-serve`.
- Le script `sync:mobile` exécute actuellement `next build`, qui ne produit pas à lui seul le dossier statique `out` attendu.
- Le projet contient des routes dynamiques et une route API Next.js utilisée par le Cron Vercel de surveillance des abonnements.
- Le fichier `package.json` déclare des scripts Electron, mais ne déclare pas directement `electron`, `electron-serve` ni `electron-builder` dans ses dépendances.
- La route de surveillance utilise une clé Supabase privilégiée côté serveur. Cette clé ne doit jamais être embarquée dans les applications PC ou Android.

## Architecture cible

### Web

- Conserver Next.js et le déploiement Vercel pour le site Web.
- Garder les routes API et tâches planifiées côté serveur.
- Conserver Supabase comme service commun d'authentification et de données.

### Android et bureau

- Produire des paquets clients locaux distincts de la compilation Web serveur.
- Réutiliser les composants d'interface et les services métier qui ne dépendent pas de Next.js côté serveur.
- Résoudre les routes dynamiques dans le client avec les identifiants de l'utilisateur connecté, plutôt que de pré-générer les pages de chaque élève ou établissement.
- Utiliser Capacitor pour Android et Electron pour le bureau.
- Les clients locaux communiquent avec Supabase via des clés publiques adaptées et les règles RLS. Aucun secret serveur/service-role ne doit être distribué dans les applications.

## Ordre de migration

1. Cartographier les imports et dépendances Next.js utilisés par les écrans, services et composants partagés.
2. Identifier les pages et fonctions qui nécessitent réellement un serveur.
3. Isoler les services métier et les composants réutilisables des dépendances spécifiques à Next.js.
4. Définir une compilation cliente dédiée aux applications locales, sans modifier le mode de compilation Web.
5. Aligner les dépendances et fichiers de verrouillage Electron/Capacitor.
6. Tester l'authentification, les rôles, la navigation, les fichiers, les notifications et les sessions sur Web, Android et bureau.
7. Mesurer les appels réseau et la consommation Vercel avant/après. Les applications locales ne suppriment pas les coûts Supabase et ne réduisent Vercel que si elles ne chargent plus l'interface depuis le serveur Web.

## Garde-fous

- Ne pas remplacer `standalone` par `export` dans la configuration Next.js existante à ce stade.
- Ne pas supprimer ni déplacer la route `/api/internal/subscription-monitor` avant d'avoir migré et testé son déclenchement planifié.
- Ne jamais intégrer `SUPABASE_SERVICE_ROLE_KEY` ou `CRON_SECRET` dans un bundle client.
- Ne pas modifier le schéma Supabase ni les politiques RLS dans cette phase frontend.
- Toute migration doit préserver la version Web et être validée sur une branche dédiée avant fusion dans `main`.
