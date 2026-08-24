# HealthGuide AI

HealthGuide AI is a full-stack web application that provides basic health assistance using AI. The project combines symptom analysis, medical image analysis, health data management, and a doctor review system.

The main goal of the project is to explore how AI can be integrated into a web application while keeping a doctor involved when a medical report needs to be reviewed.

## Architecture

The project is divided into a backend, a frontend, and a database.

```text
health-guide/
│
├── backend/
│   ├── server.js
│   ├── config/
│   │   └── db.js
│   ├── models/
│   ├── routes/
│   ├── controllers/
│   ├── middleware/
│   ├── services/
│   │   ├── smartAssistantService.js
│   │   ├── imageAnalysisService.js
│   │   └── recommendationService.js
│   └── utils/
│       └── promptBuilder.js
│
├── frontend/
│   ├── index.html
│   ├── style.css
│   ├── app.js
│   └── pages/
│       ├── assistant.html
│       ├── image-analysis.html
│       └── doctor-dashboard.html
│
└── database/
    └── schema.sql
```

## Features

### Authentication

The application uses JWT authentication and has three different roles:

* Patient
* Doctor
* Admin

Access to certain features is based on the user's role.

### Health Data

Users can add and manage their health information through the application.

The main operations include:

* Adding health records
* Viewing health history
* Viewing the latest health record

### AI Assistant

The AI assistant is used to analyze symptoms and answer health-related questions.

The main AI services are:

* `smartAssistantService.js` for symptom analysis and conversations
* `recommendationService.js` for rule-based recommendations

The assistant uses the user's health context when processing requests.

### Medical Image Analysis

The application also includes a medical image analysis feature.

`imageAnalysisService.js` handles image analysis and returns structured results with findings and confidence scores.

The current architecture also allows the image analysis part to be extended later with a separate machine learning service.

### Doctor Dashboard

Doctors can access a dashboard where they can view AI-generated reports and add their own reviews.

The idea is to use AI as an assistance tool rather than as a replacement for a doctor.

## Technologies

### Backend

* Node.js
* Express.js
* Sequelize
* MySQL
* JWT
* Bcrypt
* Express Validator

### Frontend

* HTML
* CSS
* JavaScript

### AI

* OpenRouter API
* Claude
* AI-based symptom analysis
* Medical image analysis
* Rule-based recommendations

## Security

The backend includes several security mechanisms:

* JWT authentication
* Role-based access control
* Password hashing
* Rate limiting
* Input validation
* CORS configuration

## Getting Started

### Backend

First, install the dependencies:

```bash
cd backend
npm install
```

Create a `.env` file and configure the required environment variables.

Then start the development server:

```bash
npm run dev
```

### Frontend

The frontend can be opened directly through `frontend/index.html`.

Alternatively, it can be served locally with:

```bash
npx serve frontend
```

## Environment Variables

The backend requires the following environment variables:

| Variable             | Description             |
| -------------------- | ----------------------- |
| `PORT`               | Backend server port     |
| `NODE_ENV`           | Application environment |
| `CLIENT_URL`         | Frontend URL            |
| `DB_HOST`            | MySQL host              |
| `DB_PORT`            | MySQL port              |
| `DB_NAME`            | Database name           |
| `DB_USER`            | Database username       |
| `DB_PASS`            | Database password       |
| `JWT_SECRET`         | JWT secret key          |
| `JWT_EXPIRES_IN`     | JWT expiration time     |
| `OPENROUTER_API_KEY` | OpenRouter API key      |

## API Endpoints

### Authentication

| Method | Route                | Description          |
| ------ | -------------------- | -------------------- |
| POST   | `/api/auth/register` | Register a user      |
| POST   | `/api/auth/login`    | Login                |
| GET    | `/api/auth/me`       | Get the current user |

### Health Data

| Method | Route                | Description                  |
| ------ | -------------------- | ---------------------------- |
| POST   | `/api/health`        | Add a health record          |
| GET    | `/api/health`        | Get health history           |
| GET    | `/api/health/latest` | Get the latest health record |

### AI

| Method | Route                        | Description              |
| ------ | ---------------------------- | ------------------------ |
| POST   | `/api/ai/symptoms`           | Analyze symptoms         |
| POST   | `/api/ai/vitals`             | Analyze vitals           |
| POST   | `/api/ai/image`              | Analyze a medical image  |
| GET    | `/api/ai/reports`            | Get reports              |
| GET    | `/api/ai/dashboard`          | Get the doctor dashboard |
| PATCH  | `/api/ai/reports/:id/review` | Add a doctor review      |

### Chat

| Method | Route                | Description          |
| ------ | -------------------- | -------------------- |
| POST   | `/api/chat/session`  | Start a chat session |
| POST   | `/api/chat/message`  | Send a message       |
| GET    | `/api/chat/sessions` | Get chat sessions    |

## Disclaimer

HealthGuide AI is an educational project. The information provided by the application is not intended to replace professional medical advice, diagnosis, or treatment. Users should consult a qualified healthcare professional for medical concerns.
