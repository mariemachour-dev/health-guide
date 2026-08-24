# Sprint 5: Tests & Validation (Semaine 6)

## Objectifs
- Tests unitaires pour les controllers backend
- Tests d'intégration pour les API endpoints
- Tests E2E pour les parcours utilisateur critiques
- Validation du Health Score algorithm
- Tests de performance et charge

## Structure des Tests
```
sprint5-tests/
├── backend/
│   └── tests/
│       ├── auth.test.js          # Tests auth controller
│       ├── health.test.js     # Tests health controller
│       ├── ai.test.js        # Tests AI controller
│       └── appointment.test.js  # Tests appointments
├── frontend/
│   └── tests/
│       ├── Landing.test.jsx    # Tests login/register
│       ├── Dashboard.test.jsx   # Tests dashboard
│       └── Assistant.test.jsx   # Tests AI assistant
└── e2e/
    ├── patient-flow.spec.js    # Tests parcours patient
    ├── doctor-flow.spec.js    # Tests parcours médecin
    └── ai-analysis.spec.js   # Tests analyse IA
```

## Outils de Test
- **Backend**: Jest + Supertest
- **Frontend**: Vitest + React Testing Library
- **E2E**: Playwright ou Cypress

## Couverture Cible
| Module | Couverture Minimale |
|--------|-------------------|
| Auth | 80% |
| Health | 75% |
| AI | 70% |
| Appointments | 75% |

## Tests Critiques à Implémenter

### Auth (sprint1)
- [ ] Inscription utilisateur avec validation
- [ ] Connexion JWT valide
- [ ] Protection routes par rôle
- [ ] Refresh token

### Health (sprint2)
- [ ] CRUD données santé
- [ ] Calcul Health Score
- [ ] Génération graphique tendances
- [ ] Alertes seuils

### AI (sprint3)
- [ ] Analyse symptômes
- [ ] Analyse image
- [ ] Gestion erreurs API
- [ ] Fallback local

### Features (sprint4)
- [ ] CRUD rendez-vous
- [ ] CRUD médicaments
- [ ] CRUD ordonnances
- [ ] Dashboard médecin

## CI/CD
- GitHub Actions pour запуска automatique tests
- Couverture de code via Codecov
- Status checks avant merge

## Livrables
- [ ] Tests unitaires > 70% couverture
- [ ] Tests d'intégration principaux
- [ ] Pipeline CI configuré
- [ ] Rapport de tests

## Execution
```bash
# Backend tests
cd backend
npm test

# Frontend tests  
cd frontend
npm test

# E2E tests
npx playwright test
