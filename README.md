# JURY PRO

Plateforme universelle de notation de concours (humour, danse, chant, théâtre, photo, sport, appels à projets…).
Une seule application, deux espaces reliés à une base PostgreSQL centrale :

- **Application jury** (PWA tablette / smartphone) : Accueil → Sélection du concours → Identification → Participants → Notation → Validation → Transmission.
- **Espace administration** (ordinateur) : concours, grilles, participants, jurés, suivi en temps réel, classements, exports PDF/Excel.

## Démarrage rapide (démonstration)

Prérequis : Node.js 22+, PostgreSQL 14+.

```bash
createdb jurypro_demo
npm run install:all
npm run seed:demo          # 4 concours, 7 jurés, 23 participants (base marquée « demo »)
npm run build              # compile l'application web
npm start                  # http://localhost:4000
```

| Rôle | Identifiant | Mot de passe |
|---|---|---|
| Super-administrateur | `admin` | `Admin2026!` |
| Admin de l'organisation DJIB'UP | `djibup.admin` | `Djibup2026!` |
| Jurés | `jury1` … `jury6` | `Jury2026!` |

Affectations de démonstration : `jury1` → DJIB'UP + Danse · `jury2`, `jury3` → DJIB'UP · `jury4` → Danse + Chant · `jury5` → Chant + Photo · `jury6` → Photo · `jury.inactif` (compte désactivé).

## Tests

```bash
createdb jurypro_test
npm test                   # 17 tests API (scénarios 1 à 17 + règles, exports, import)
npm run seed:demo && npm start &   # puis :
npm run test:e2e           # parcours complet sur iPad / tablette Android émulés (30 vérifications)
```

## Documentation

- [Documentation technique](docs/DOCUMENTATION_TECHNIQUE.md)
- [Guide d'utilisation](docs/GUIDE_UTILISATION.md)
- Captures : [docs/captures](docs/captures)
