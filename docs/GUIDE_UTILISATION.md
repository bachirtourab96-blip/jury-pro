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

Menu de gauche : Tableau de bord · Organisations · Concours · Participants · Jurés · Grilles de notation · Évaluations · Résultats & Classement · Rapports & Exports · Paramètres. En haut : cloche des notifications et menu du profil (mot de passe, déconnexion).

### Rôles
- **Super-administrateur** : toutes les organisations, identité visuelle de la plateforme.
- **Administrateur d'organisation** : uniquement les concours, jurés et comptes de son organisation.
- **Observateur** : consultation seule (aucune modification possible, contrôlé par le serveur).
- **Juré** : uniquement les participants qui lui sont attribués, dans les concours auxquels il est affecté.

Les comptes administrateur/observateur se gèrent dans **Paramètres → Gestion des accès**.

### Préparer un concours
1. **Concours → + Nouveau concours** : nom, organisation, affiche, dates, lieu, statut, visibilité (les autres options sont dans « Options du concours »). La page de configuration s'ouvre aussitôt, avec 5 onglets.
2. **Critères de notation** : intitulé, description, maximum, obligatoire (le juré ne peut pas valider sans le remplir), notes décimales et pondération (interrupteurs, désactivés par défaut). Modèles réutilisables.
3. **Participants** : ajout, import Excel/CSV, numéros automatiques, ordre de passage (flèches), retrait/réintégration sans perte de données.
4. **Jurés** : « Nouveau juré » (identifiant et mot de passe générés, affichés une seule fois), import en masse, affectation de jurés existants, retrait, réinitialisation du mot de passe.
5. **Répartition** (onglet Jurés) : tous les jurés évaluent tout le monde, répartition automatique (N jurés par participant) ou manuelle. Toujours « Aperçu » puis « Valider la répartition ».
6. **Ouvrir les évaluations** (bouton en haut de la page du concours).

### Pendant le concours
- **Évaluations et résultats → Suivi en direct** : jurés connectés, ayant commencé, terminé ; évaluations reçues et en attente par participant ; filtres.
- **Autoriser une modification** : rouvre une évaluation avec justification ; l'ancienne version reste dans l'historique.
- Un juré qui a oublié son mot de passe clique « Mot de passe oublié ? » : vous recevez une notification et réinitialisez son mot de passe.

### Après le concours
1. **Clôturer**.
2. **Classement** : moyennes, nombre d'évaluations, égalités signalées. Les **règles de départage** et la condition du classement définitif sont choisies par l'administrateur (aucune règle automatique).
3. **Établir le classement définitif**, puis **Publier les résultats** si souhaité.
4. **Exports** : rapport final PDF, classement PDF, résultats Excel, liste des participants, évaluations manquantes, récapitulatif par juré, fiche par participant.

### Paramètres
Une seule page : organisation, logo et couleurs, langues, gestion des accès, notifications, sécurité, préférences d'affichage.

## Démonstration
La base de démonstration affiche un bandeau jaune « DONNÉES DE DÉMONSTRATION ». Elle est distincte de la base réelle et ne peut pas être ouverte en production.
