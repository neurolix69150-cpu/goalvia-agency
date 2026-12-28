# GoalVia Agency : site + application iPhone et Android

Un seul projet produit les trois. Une modification dans `src/data` met à jour le site et les apps.

## Où modifier quoi

| Je veux… | Fichier |
| --- | --- |
| Changer un club, un texte, ajouter un joueur ou une vidéo | `src/data/joueurs.ts` |
| Changer un membre ou un service | `src/data/equipe.ts` |
| Compléter les mentions légales, ajouter Instagram, ouvrir le site à Google | `src/data/site.ts` |
| Ajouter une photo | déposer le fichier dans `public/photos/` |

Noms des photos : ceux du brief (`joueur-clinton-njie.png`, `equipe-mehdi-hebbar.jpg`…). Elles remplacent les initiales automatiquement. `hero.jpg` ajoute la photo teintée en bleu sur l'accueil. Compresser chaque photo sous 300 Ko.

Club à confirmer : `club: null` le masque. Pour l'afficher, mettre `club: 'Nom du club'`.

## 1. Domaine (urgent)

Le 28 décembre 2026, goalviaagency.com était libre. Le réserver au nom de l'agence : https://vercel.com/domains ou https://www.ovhcloud.com/fr/domains/

## 2. Mise en ligne

Le dépôt `neurolix69150-cpu/goalvia-agency` est relié au projet Vercel `goalvia-agency` (équipe Golvia). Chaque modification envoyée sur la branche `main` met à jour https://goalvia-agency.vercel.app toute seule.

Une fois le domaine réservé : Vercel, projet, Settings, Domains, ajouter `www.goalviaagency.com` et `goalviaagency.com`.

Ne jamais mettre dans ce dépôt les dossiers PDF des joueurs : ils contiennent des passeports et des visas.

## 3. Formulaire et boîte info@

1. Créer la boîte `info@goalviaagency.com` chez l'hébergeur e-mail choisi et ses redirections vers les Gmail de l'agence. Ne jamais écrire ces Gmail dans le projet.
2. Créer un compte Resend : https://resend.com/signup, puis ajouter le domaine : https://resend.com/domains. Copier dans le DNS les lignes SPF et DKIM données, et ajouter DMARC : nom `_dmarc`, type TXT, valeur `v=DMARC1; p=none; rua=mailto:info@goalviaagency.com`.
3. Créer une clé : https://resend.com/api-keys. Dans Vercel, Settings, Environment Variables : `RESEND_API_KEY`. Redéployer.
4. Tester un vrai envoi. Sans la clé, le formulaire affiche une erreur et propose l'e-mail : il ne prétend jamais avoir envoyé.

## 4. Android

- GitHub, onglet Actions, « Application Android » : à la fin, télécharger `GoalVia-Android-test`. C'est un APK à installer directement sur le téléphone.
- Pour Google Play, créer la clé de signature une seule fois, avec un mot de passe à conserver (sans lui, plus de mise à jour simple) :
  `keytool -genkeypair -v -keystore goalvia.jks -alias goalvia -keyalg RSA -keysize 2048 -validity 10000`
- Dans GitHub, Settings, Secrets and variables, Actions, ajouter `ANDROID_KEYSTORE_PASSWORD` et `ANDROID_KEYSTORE_BASE64`. Sous Windows (PowerShell) : `[Convert]::ToBase64String([IO.File]::ReadAllBytes("goalvia.jks")) | Set-Clipboard`
- Relancer l'action, récupérer `GoalVia-Google-Play` et l'envoyer sur https://play.google.com/console

## 5. iPhone

- Compte Apple Developer payant obligatoire : https://developer.apple.com/programs/enroll/
- Apple impose un Mac pour signer. Sur un Mac : `npm install`, `npm run app:ios`, choisir l'équipe dans Signing & Capabilities, puis Product, Archive, Distribute App. Sans Mac : https://codemagic.io compile en ligne.
- L'action « Application iPhone » vérifie seulement que le projet compile.
- En attendant, le site s'installe sur iPhone : Safari, Partager, « Sur l'écran d'accueil ».

## 6. Ouvrir au public

1. Compléter `legal` dans `src/data/site.ts`, obtenir l'accord de Mehdi, passer `ouvert` à `true`.
2. Si une mention légale manque, la mise en ligne est refusée.
3. Déclarer le site : https://search.google.com/search-console (sitemap : `https://www.goalviaagency.com/sitemap.xml`).

## Commandes

`npm install`, `npm run dev` (voir le site en local), `npm run build` (construire et contrôler), `npm run app:sync` (mettre à jour les apps).
