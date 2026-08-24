# 🩺 HealthGuide AI — Projet PFA

## 📋 Résumé du Projet

HealthGuide AI est une application web médicale intelligente offrant trois couches d'IA: analyse de symptômes, analyse d'images médicales, et un tableau de bord pour la revue des rapports par les médecins.

---

## 🎯 Objectifs du Projet

### Objectif Principal
Développer une application de santé connectée permettant aux patients de:
- Suivre leurs données de santé en temps réel
- Obtenir des recommandations personnalisées via l'IA
- Consulter un médecin à distance
- Analyser leurs symptômes et images médicales

### Objectifs Spécifiques
1. **Pour les Patients**
   - Dashboard interactif avec Score de Santé
   - Assistant IA pour analyse de symptômes
   - Analyse d'images médicales (radiographies, mélanomes)
   - Gestion des médicaments et rendez-vous
   - Historique de conversations avec l'IA

2. **Pour les Médecins**
   - Tableau de bord pour revoir les rapports IA
   - Ajout de notes cliniques
   - Gestion des patients et ordonnances
   - Suivi des cas critiques

---

## 🔍 Problématique

### Problèmes Identifiés

| Problème | Description |
|----------|-------------|
| **P1** | Accès limité aux soins médicaux |
| **P2** | Difficulté à comprendre les symptômes |
| **P3** | Pas d'outil d'analyse d'images médicales personnel |
| **P4** | Manque de suivi médical continu |
| **P5** | Délai d'attente pour consultation médicale |
| **P6** | Gestion complexe des médicaments |
| **P7** | Revue des rapports IA sans intervention humaine |

### Solutions Proposées

| Solution | Problème Résolu |
|----------|-----------------|
| Assistant IA 24/7 | P1, P2, P5 |
| Analyse d'images médicales | P3 |
| Dashboard santé temps réel | P4 |
| Gestion médicaments | P6 |
| Doctor Dashboard | P7 |

---

## 💡 Solution

### Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      FRONTEND (React)                       │
│  ┌─────────┐ ┌──────────┐ ┌───────┐ ┌──────────────────┐  │
│  │Dashboard│ │ Assistant│ │ Image │ │ Doctor Dashboard │  │
│  └─────────┘ └──────────┘ │Analysis│ └──────────────────┘  │
│                            └───────┘                        │
└───────────────────────────┬─────────────────────────────────┘
                            │ REST API
┌───────────────────────────┴─────────────────────────────────┐
│                     BACKEND (Node.js)                       │
│  ┌──────────────┐  ┌────────────┐  ┌────────────────────┐  │
│  │ Auth (JWT)   │  │ AI Layer   │  │ Doctor Review     │  │
│  │ RBAC         │  │ OpenRouter │  │ Dashboard         │  │
│  └──────────────┘  └────────────┘  └────────────────────┘  │
└───────────────────────────┬─────────────────────────────────┘
                            │
┌───────────────────────────┴─────────────────────────────────┐
│                   DATABASE (MySQL)                          │
│  Users │ HealthData │ Medications │ Appointments │ AIReports │
└─────────────────────────────────────────────────────────────┘
```

### Stack Technique

| Composant | Technologie |
|-----------|------------|
| Backend | Node.js, Express |
| Base de données | MySQL, Sequelize |
| Frontend | React, Vite |
| IA | OpenRouter (GPT-4o) |
| Auth | JWT |
| Charts | Recharts |
| Styles | CSS Modules |

---

## 📅 Planification par Sprint

### Sprint 0: Setup & Configuration (Semaine 1)

**Objectifs:**
- Configuration environnement développement
- Initialisation Node.js et React
- Setup base de données MySQL

**Livrables:**
- [x] Backend Express fonctionnel
- [x] Base de données MySQL opérationnelle
- [x] Frontend React configuré
- [x] Structure du projet

**Fichiers:**
```
sprint0-setup/
├── server.js
├── db.js
├── package.json
├── vite.config.js
├── schema.sql
└── README.md
```

---

### Sprint 1: Authentification (Semaine 2)

**Objectifs:**
- Système d'authentification JWT
- Inscription/connexion utilisateurs
- Gestion rôles (patient/doctor/admin)

**User Stories:**
| ID | Description |
|----|-------------|
| US1.1 | Inscription avec email/mot de passe |
| US1.2 | Connexion sécurisée |
| US1.3 | Accès dashboard patient |
| US1.4 | Accès dashboard médecin |

**API Endpoints:**
```
POST   /api/auth/register
POST   /api/auth/login
GET    /api/auth/me
```

**Fichiers:**
```
sprint1-auth/
├── authController.js
├── authRoutes.js
├── authMiddleware.js
├── User.js
├── AuthContext.jsx
├── Landing.jsx
└── README.md
```

---

### Sprint 2: Dashboard & Statistiques (Semaine 3)

**Objectifs:**
- Dashboard patient interactif
- Calcul du Health Score
- Graphiques de tendances

**Algorithme Health Score (0-100):**
| Critère | Points |
|---------|--------|
| Tension artérielle | 20 |
| Glucose | 20 |
| Fréquence cardiaque | 15 |
| Oxygène sanguin | 15 |
| Poids/BMI | 15 |
| Température | 15 |

**Fichiers:**
```
sprint2-dashboard/
├── Dashboard.jsx
├── Dashboard.module.css
├── healthController.js
├── statsController.js
├── HealthData.js
├── HealthProfile.js
├── Layout.jsx
├── App.jsx
└── README.md
```

---

### Sprint 3: IA & Analyse d'Images (Semaine 4)

**Objectifs:**
- Assistant IA pour symptômes
- Analyse d'images médicales
- Dashboard médecin pour revues

**Fonctionnalités:**
1. **Analyse de Symptômes**
   - NLP via OpenRouter (GPT-4o)
   - Évaluation du niveau de risque
   - Recommandations personnalisées

2. **Analyse d'Images**
   - Upload X-rays, mélanomes
   - Vision AI
   - Score de confiance

3. **Doctor Dashboard**
   - Vue des rapports en attente
   - Ajout notes cliniques

**API Endpoints:**
```
POST   /api/ai/symptoms
POST   /api/ai/vitals
POST   /api/ai/image
GET    /api/ai/reports
GET    /api/ai/dashboard
PATCH  /api/ai/reports/:id/review
```

**Fichiers:**
```
sprint3-ai/
├── aiController.js
├── chatController.js
├── aiRoutes.js
├── aiProvider.js
├── smartAssistantService.js
├── imageAnalysisService.js
├── recommendationService.js
├── Assistant.jsx
├── ImageAnalysis.jsx
└── README.md
```

---

### Sprint 4: Profil, Médicaments & Rendez-vous (Semaine 5)

**Objectifs:**
- Gestion du profil utilisateur
- Suivi des médicaments
- Système de rendez-vous
- Dashboard médecin avancé

**Fonctionnalités Patient:**
- Voir/modifier profil santé
- Liste médicaments
- Prendre rendez-vous

**Fonctionnalités Médecin:**
- Dashboard patients
- Créer ordonnances
- Gérer rendez-vous

**API Endpoints:**
```
GET/PUT   /api/profile
GET/POST  /api/medications
GET/POST  /api/appointments
GET       /doctor/patients
GET/POST  /doctor/prescriptions
```

**Fichiers:**
```
sprint4-features/
├── doctorController.js
├── medicationController.js
├── appointmentController.js
├── Profile.jsx
├── Medications.jsx
├── Appointments.jsx
├── DoctorDashboard.jsx
└── README.md
```

---

### Sprint 5: Tests, Documentation & Final (Semaine 6)

**Objectifs:**
- Tests unitaires et intégration
- Documentation complète
- Préparation soutenance

**Plan de Tests (18 cas):**

| # | Catégorie | Cas de Test |
|---|-----------|-------------|
| 1-5 | Auth | Inscription, connexion, validation |
| 6-9 | Dashboard | Ajout données, Health Score |
| 10-12 | IA | Analyse symptômes, images, revue |
| 13-16 | Médicaments/RDV | CRUD complet |
| 17-18 | Frontend | Navigation patient/médecin |

**Livrables Finaux:**
- [x] 18 cas de tests documentés
- [x] README complet
- [x] Schéma base de données
- [x] Application fonctionnelle

**Fichiers:**
```
sprint5-tests/
├── README.md
├── XRay.png
└── test-ai.js
```

---

## ⚠️ Avertissement Médical

> HealthGuide AI est fourni à titre informatif uniquement. Il ne remplace pas les conseils médicaux professionnels, le diagnostic ou le traitement. Consultez toujours un professionnel de santé qualifié.

---

## 🚀 Instructions de Démarrage

### Backend
```bash
cd backend
npm install
cp .env.example .env
# Configurer .env avec vos variables
npm run dev
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

---

## 📊 Métriques du Projet

| Métrique | Valeur |
|----------|--------|
| Durée totale | 6 semaines |
| Nombre de sprints | 5 + 1 setup |
| Équipe | 1 développeur |
| Tech stack | MERN + AI |
| API calls | REST |
| Base de données | MySQL |

---

*Document généré pour le projet PFA - HealthGuide AI*
