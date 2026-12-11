# Audit technique — socle frontend multiplateforme

Date de l'audit : 11 décembre 2026
Branche : `feat/multi-platform-foundation`

## Vérifications supplémentaires

### Compilation et gestion des paquets

- Le dépôt contient à la fois `package-lock.json` (lockfile npm v3) et `pnpm-lock.yaml` (lockfile v9).
- `package.json` annonce pourtant `pnpm@10.28.0` comme gestionnaire officiel.
- Les dépendances Electron (`electron`, `electron-serve`, `electron-builder`) ne figurent pas dans les dépendances déclarées du manifeste consulté, alors que les scripts et `electron/main.js` les utilisent.
- Le script `sync:mobile` lance `next build` puis `cap sync`, mais Capacitor cible `out`. La configuration Next.js actuelle ne génère pas ce dossier.
- Le script `export` utilise l'ancienne commande `next export`; avec Next.js 15, l'export statique se configure via `output: 'export'` au build. Cette option n'est pas activable globalement sans traiter les routes incompatibles.

### Authentification et sessions

Deux services d'authentification coexistent :
- `services/authentification.service.ts` contient une authentification locale de démonstration, des identifiants codés en dur et une session stockée dans localStorage/cookie.
- `services/authentification.supabase.service.ts` utilise Supabase Auth et le RPC `get_my_auth_context`.

Cette coexistence doit être clarifiée avant de créer les paquets locaux. Il faut s'assurer que les écrans de production utilisent tous le service Supabase et qu'aucune donnée de démonstration ni identifiant codé en dur n'est accessible dans le parcours de production. Le cookie local de démonstration ne doit pas être considéré comme une preuve d'identité ou d'autorisation.

Le service Supabase navigateur persiste déjà sa session via le stockage du navigateur et active le rafraîchissement automatique. Le comportement devra être testé dans les WebViews Android et Electron, notamment après fermeture/réouverture, perte de réseau et retour d'arrière-plan.

### Configuration Supabase

- `lib/supabase/client.ts` construit un client navigateur avec une clé publique (publishable), ce qui est adapté au client sous réserve des politiques RLS.
- `app/api/internal/subscription-monitor/route.ts` utilise une clé service-role et un secret Cron côté serveur. Cette route doit rester exclusivement côté serveur.
- `lib/supabase.ts` expose un constructeur de client serveur utilisant la service-role si la variable est présente. Avant le découpage en paquet client, il faudra vérifier les imports de ce module afin qu'il ne soit jamais inclus dans un bundle navigateur.
- `lib/supabase-config.ts` expose aussi des propriétés de configuration serveur. Vérifier tous ses imports avant toute séparation ; ne pas importer ce module dans les écrans clients.

## Décisions techniques

1. Garder le build Next.js Web en mode `standalone` pendant la migration.
2. Ne pas réutiliser `next build` comme s'il produisait un dossier statique `out`.
3. Ne pas ajouter seulement des dépendances Electron dans `package.json` sans régénérer et valider le lockfile avec le gestionnaire officiel.
4. Choisir explicitement un gestionnaire de paquets (pnpm est celui déclaré) et rationaliser les lockfiles dans une modification séparée, après vérification de l'environnement CI.
5. Isoler le code navigateur Supabase du code serveur Supabase et empêcher les imports serveur dans les composants clients.
6. Faire l'inventaire des imports et des usages des deux services d'authentification avant de retirer ou modifier l'ancien service local.
7. Évaluer une application cliente dédiée (par exemple Vite) qui réutilise les composants et services compatibles, plutôt que forcer toutes les routes Next.js à devenir statiques.

## Changements non effectués

Aucun fichier de configuration de production, aucune clé, aucun schéma Supabase, aucune règle RLS et aucune route API n'a été modifié pendant cet audit. Aucun build ni déploiement Vercel n'a été lancé depuis cette branche.
