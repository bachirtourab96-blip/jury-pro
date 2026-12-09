# JURY PRO — Guide d'utilisation

## Partie 1 — Juré

1. **Ouvrez JURY PRO** (adresse communiquée par l'organisation). Conseil : « Ajouter à l'écran d'accueil » pour l'utiliser comme une application.
2. **Touchez le concours** que vous devez juger.
3. **Identifiez-vous** avec le nom d'utilisateur et le mot de passe remis par l'administration.
   - « Identifiant ou mot de passe incorrect » : vérifiez la saisie.
   - « Vous n'êtes pas autorisé à accéder à ce concours » : contactez l'administration (vous n'y êtes pas affecté).
4. **Liste des participants** : chaque carte indique *À évaluer*, *En cours* ou *Évaluation validée*. Les filtres permettent de n'afficher que ceux qui restent.
5. **Touchez un participant** : la grille du concours s'affiche.
6. **Saisissez vos notes** au clavier numérique (chaque note est bornée par son maximum ; les critères marqués \* sont obligatoires). Le total se calcule seul. Vos saisies sont sauvegardées automatiquement.
7. **VALIDER L'ÉVALUATION** → vérifiez le récapitulatif → **Confirmer et transmettre**.
8. L'écran **ÉVALUATION TRANSMISE AVEC SUCCÈS** affiche la note, l'heure et l'accusé de réception du serveur. L'évaluation est désormais **verrouillée**.
   - Sans réseau : « Évaluation enregistrée sur l'appareil » ; elle partira seule au retour de la connexion. Ne vous déconnectez pas avant.
9. **PARTICIPANT SUIVANT** ou **RETOUR À LA LISTE**.
10. Une fois tous les participants évalués : **FÉLICITATIONS !** puis **TERMINER MA SESSION**. L'administration est prévenue.

Une erreur après validation ? Signalez-la à l'administration : elle seule peut rouvrir une évaluation.
Langue (FR / ع / EN) et thème clair/sombre : boutons en haut de l'écran.

## Partie 2 — Administration (`/admin`)

### Préparer un concours
1. **Concours → + CRÉER UN CONCOURS** : nom, préfixe des numéros (ex. `DJU`), logo, affiche, organisateur, catégorie, date, lieu, visibilité sur l'accueil, **mode anonyme ou nominatif**, photos, notes décimales, nombre maximal de jurés.
2. **Critères** : ajoutez vos critères (intitulé, description, note maximale, type Points ou Oui/Non, pondération, obligatoire). Vous pouvez **appliquer un modèle** ou **enregistrer la grille comme modèle**. Chaque concours garde sa propre copie.
3. **Participants** : ajout un par un ou **import Excel/CSV** (colonnes `Nom`, `Passage`, `Code`, `Photo`). Numéros générés automatiquement (`DJU-001`…).
4. **Jurés** : créez les comptes (un mot de passe est proposé ; notez-le, il n'est affiché qu'une fois), affectez-les à un ou plusieurs concours. Réinitialisation du mot de passe et désactivation depuis **Jurés**.
5. Statut **Prochainement** pour l'afficher sur l'accueil, puis **Ouvrir les évaluations** le jour J (le mode d'affichage se verrouille).

### Pendant le concours
- **Suivi en temps réel** : chaque validation apparaît instantanément avec ses notes détaillées, le juré, l'heure et l'accusé ; progression par juré (ex. « 18/20 participants ») et taux global.
- **Autoriser une modification** : rouvre une évaluation avec justification obligatoire ; l'ancienne version reste dans l'historique.

### Après le concours
1. **Clôturer le concours**.
2. **Résultats** : classement provisoire, notes individuelles (matrice participants × jurés), évaluations manquantes, égalités.
3. **Établir le classement définitif** (possible seulement quand toutes les évaluations attendues sont reçues).
4. **Publier les résultats** si souhaité (page publique sans aucune note de juré).
5. **Exports** : rapport final PDF, classement général PDF, tableau Excel complet, rapport par juré, relevé individuel.

### Super-administrateur
**Organisations · Identité visuelle** : créer des organisations et leurs administrateurs (chacun ne voit que ses propres concours), changer le nom, le logo et les couleurs de la plateforme. **Historique** : journal de toutes les actions.

## Démonstration
La base de démonstration affiche un bandeau jaune « DONNÉES DE DÉMONSTRATION ». Elle est distincte de la base réelle et ne peut pas être ouverte en production.
