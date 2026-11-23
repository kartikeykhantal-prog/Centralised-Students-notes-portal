# Centralised Students Notes Portal

A role-based academic portal for students, teachers, and administrators. It centralises subject notes, academic resources, assignments, submissions, and AI-powered study assistance in one web application.

**Repository:** [kartikeykhantal-prog/Centralised-Students-notes-portal](https://github.com/kartikeykhantal-prog/Centralised-Students-notes-portal)  
**Live application:** [https://centralised-students-notes-portal.vercel.app](https://centralised-students-notes-portal.vercel.app)

---

## Contents

- [Overview](#overview)
- [Features](#features)
- [Roles and access](#roles-and-access)
- [Technology stack](#technology-stack)
- [Architecture](#architecture)
- [Project structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Local setup](#local-setup)
- [Environment variables](#environment-variables)
- [Running the application](#running-the-application)
- [AI service setup](#ai-service-setup)
- [Build and validation](#build-and-validation)
- [Deployment](#deployment)
- [API overview](#api-overview)
- [Security notes](#security-notes)
- [Troubleshooting](#troubleshooting)

## Overview

The portal organises learning material around **branches, semesters, and subjects**. Administrators manage the academic structure and student access, teachers manage their assigned subjects and learning resources, and students access material and submit assignments relevant to their academic profile.

The application consists of a React frontend, an Express/MongoDB backend, and a separate FastAPI AI microservice.

## Features

### Academic organisation
- Branches can be created and managed by administrators.
- Academic content is organised by semester and subject.
- Subjects can be assigned to one or more branches.
- Student subject access is restricted according to the student's branch and current semester.
- Teachers can be assigned to specific semesters, branches, and subjects.

### Notes and study materials
- Upload and manage subject materials.
- Organise material by module and type, including notes, question banks, and previous-year question papers (PYQs).
- Store uploaded files in Cloudinary and keep their metadata in MongoDB.
- Open uploaded resources from the subject page.

### Assignments and submissions
- Teachers and administrators can create, edit, and delete subject-specific assignments.
- Assignments support instructions, due dates, and optional attachments.
- Students can view assignments for their accessible subjects.
- Students can submit a written response, an attachment, or both.
- Teachers can review submissions and provide feedback and grades.
- Students can view their submission status and review feedback.

### Student and teacher administration
- Manage authorised student records through the student roster.
- Import authorised student data from a spreadsheet.
- Manage teacher accounts and teaching assignments.
- Protect administrative actions with role-based access control.

### AI study assistance
- Subject-aware AI chat for academic questions.
- A separate general AI assistant for students, teachers, and administrators.
- Notes ingestion and retrieval for subject-aware answers.
- PYQ topic analysis and important-topic insights.
- Groq is attempted first for chat generation, with Gemini used as a fallback in the subject AI service.

### Authentication
- Student, teacher, and administrator roles.
- Password hashing.
- Short-lived access tokens and refresh-token cookies.
- Protected API routes and role-aware access checks.

## Roles and access

| Role | Typical capabilities |
| --- | --- |
| Student | Access permitted branch/semester subjects, view notes and assignments, submit work, use AI assistance. |
| Teacher | Access assigned subjects, upload learning materials, manage assignments, review student submissions. |
| Admin / Superadmin | Manage academic structure, branches, subjects, teachers, authorised students, and administrative resources. |

Access is enforced by the backend. Hiding a frontend control is not treated as a security boundary.

## Technology stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 19, React Router, Vite, Tailwind CSS |
| Backend | Node.js, Express 5 |
| Database | MongoDB, Mongoose |
| File storage | Cloudinary, Multer |
| Authentication | JSON Web Tokens, bcryptjs, httpOnly refresh cookie |
| AI API | Python, FastAPI |
| AI / retrieval | Groq, Google Gemini, MongoDB vector search |
| Deployment | Vercel (frontend), Render (backend and AI service, where configured) |

## Architecture

```text
Browser
  |
  v
React + Vite frontend
  |
  | /api/*
  v
Express backend (Node.js)
  |             |                 |
  v             v                 v
MongoDB      Cloudinary      FastAPI AI service
                                  |
                                  v
                         Groq / Google Gemini
                                  |
                                  v
                         MongoDB AI collections
```

- The frontend communicates with the Express backend through the `/api` path.
- The backend stores application data in MongoDB and uploads files to Cloudinary.
- The backend communicates with the AI service using the `X-AI-Service-Key` header.
- The AI service uses MongoDB collections for note chunks, PYQ analytics, and chat caching.

## Project structure

```text
.
├── backend/
│   ├── config/             # Environment, database, auth, Cloudinary configuration
│   ├── controllers/        # Request handlers
│   ├── middleware/         # Authentication, authorization, uploads, errors
│   ├── routes/             # Express API routes
│   ├── services/           # Backend service integrations
│   ├── utils/              # Shared backend utilities
│   ├── models.js           # Mongoose models
│   └── server.js           # Express application entry point
├── frontend/
│   ├── src/
│   │   ├── components/     # Reusable UI components
│   │   ├── pages/          # Application pages
│   │   ├── api.js          # Frontend API client
│   │   └── styles.css      # Application styles
│   ├── dist/               # Production build output
│   └── vite.config.mjs     # Vite configuration
├── ai-service/
│   ├── main.py             # FastAPI application
│   ├── chat_service.py     # AI chat and retrieval logic
│   ├── ingest_service.py   # PDF ingestion and PYQ processing
│   ├── database.py         # AI database collections
│   └── requirements.txt    # Python dependencies
├── scripts/                # Utility scripts
├── .env.example            # Backend environment variable template
├── package.json
└── vercel.json             # Frontend routing and API rewrite configuration
```

## Prerequisites

Install the following before running the project:

- **Node.js** (use a current supported LTS release) and npm.
- **Python 3.10+** for the AI service.
- A MongoDB database (local MongoDB or MongoDB Atlas).
- A Cloudinary account for file uploads.
- API credentials for the AI providers you intend to use.

Some AI features require a MongoDB Atlas deployment with a configured vector search index. A normal local MongoDB instance may not support the vector-search pipeline used by the subject AI chat.

## Local setup

### 1. Clone the repository

```bash
git clone https://github.com/kartikeykhantal-prog/Centralised-Students-notes-portal.git
cd Centralised-Students-notes-portal
```

### 2. Install Node dependencies

```bash
npm install
```

### 3. Configure backend environment

Create a local `.env` file from the example:

```bash
cp .env.example .env
```

Edit `.env` and provide the values required by your setup. See [Environment variables](#environment-variables).

### 4. Start the backend and frontend

For development, the root `dev` script starts the Express backend and Vite frontend together:

```bash
npm run dev
```

Open the Vite URL printed in the terminal (normally [http://localhost:5173](http://localhost:5173)).

Alternatively, use two terminals:

**Terminal 1 — backend**

```bash
npm start
```

**Terminal 2 — frontend**

```bash
npm run frontend:dev
```

The backend listens on port `3000` by default. The Vite development server normally listens on port `5173` and proxies API requests to the backend.

## Environment variables

Never commit real credentials. The repository's `.env.example` is the starting template for the Node.js backend.

### Backend

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` | MongoDB connection string for application data. |
| `ADMIN_USERNAME` | Configured administrator username. |
| `ADMIN_PASSWORD` | Configured administrator password. Use a strong secret. |
| `ACCESS_TOKEN_SECRET` | Secret used to sign access tokens. |
| `REFRESH_TOKEN_SECRET` | Separate secret used to sign refresh tokens. |
| `ACCESS_TOKEN_DURATION` | Access-token lifetime (example in template: `15m`). |
| `REFRESH_TOKEN_DURATION` | Refresh-token lifetime (example in template: `7d`). |
| `REFRESH_COOKIE_NAME` | Refresh-token cookie name. |
| `REFRESH_COOKIE_MAX_AGE` | Refresh-cookie lifetime in milliseconds. |
| `MAX_FILE_SIZE_BYTES` | Maximum accepted upload size in bytes. Template default: `10485760` (10 MiB). |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name. |
| `CLOUDINARY_API_KEY` | Cloudinary API key. |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret. |
| `AI_SERVICE_URL` | Base URL of the FastAPI AI service. |
| `AI_SERVICE_API_KEY` | Shared secret used by the backend and AI service. |
| `AI_PROVIDER` | AI provider selection setting from the environment template. |
| `GEMINI_API_KEY` | Google AI API key used by configured AI features. |
| `GEMINI_MODEL` | Gemini model setting from the environment template. |
| `GEMINI_IMAGE_MODEL` | Image-generation model setting from the environment template. |
| `OPENAI_API_KEY` | Optional provider key present in the environment template. |
| `AI_CHAT_MODEL` | Chat model setting present in the environment template. |

The application also uses `PORT` when supplied by the hosting platform; otherwise the backend defaults to `3000`.

### AI service

The FastAPI service reads its own process environment. Configure these values in the AI service's local environment or hosting platform:

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` | MongoDB connection string used by the AI service. |
| `DB_NAME` | AI database name. Defaults to `academic_portal`. |
| `AI_SERVICE_API_KEY` | Must match the backend's `AI_SERVICE_API_KEY`. |
| `GEMINI_API_KEY` | Gemini key for embeddings, ingestion, and fallback generation. |
| `GROQ_API_KEY` | Groq key for primary chat generation. |

Use the same trusted MongoDB deployment for the collections that the application and AI service are intended to share. Do not put API keys in source code, frontend variables, or public client-side configuration.

## Running the application

Useful root commands:

| Command | Description |
| --- | --- |
| `npm install` | Install Node.js dependencies. |
| `npm run dev` | Start backend and frontend development servers together. |
| `npm start` | Start the Express backend. |
| `npm run frontend:dev` | Start only the Vite frontend. |
| `npm run build` | Build the frontend for production. |
| `npm test` | Run the package's configured Node syntax check for the backend entry point. |

### AI service setup

From the repository root:

```bash
cd ai-service
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

Configure the AI service environment variables listed above, then start FastAPI:

```bash
uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

The local health endpoint is [http://127.0.0.1:8000/](http://127.0.0.1:8000/). FastAPI's interactive API documentation is available at [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs).

Set the backend's `AI_SERVICE_URL` to `http://127.0.0.1:8000` and configure the matching `AI_SERVICE_API_KEY` in both services.

### AI retrieval index

The subject chat creates 768-dimensional Gemini embeddings and performs MongoDB vector search against the `notechunks` collection using an index named `vector_index`. Configure a MongoDB Atlas Vector Search index with the expected vector field and metadata filters before relying on notes-based retrieval. The AI service also uses `pyqanalytics` and `chatcache` collections.

## Build and validation

Build the production frontend:

```bash
npm run build
```

Check backend JavaScript syntax for the main server:

```bash
node --check backend/server.js
```

The production frontend output is written to `frontend/dist`. The Express server serves this directory when it is present.

## Deployment

The repository includes a Vercel configuration that rewrites `/api/*` requests to the configured Render backend and routes other paths to the frontend application.

### Frontend — Vercel

1. Import the GitHub repository into Vercel.
2. Use the repository root as the project root.
3. Ensure the build command is `npm run build`.
4. Ensure the output directory is `frontend/dist` if it is not detected automatically.
5. Deploy the `main` branch.

### Backend — Render

1. Create a Web Service connected to this GitHub repository.
2. Use the repository root as the service root.
3. Set the start command to `npm start`.
4. Configure the backend environment variables in the Render dashboard.
5. Confirm that the service can connect to MongoDB and Cloudinary.

### AI service — separate Python service

Deploy `ai-service` as a separate Python web service if AI features are required in production. Install dependencies from `ai-service/requirements.txt`, start FastAPI with an ASGI server (for example, `uvicorn main:app --host 0.0.0.0 --port $PORT`), and configure its environment variables. Set the backend's `AI_SERVICE_URL` to the deployed AI service URL and use the same `AI_SERVICE_API_KEY` on both services.

After deployment, verify each service independently. A successful frontend deployment does not prove that the backend, database, Cloudinary uploads, or AI service are healthy.

## API overview

The Express backend exposes authenticated routes for these application areas:

| Area | Route examples | Purpose |
| --- | --- | --- |
| Authentication | `/login`, `/register`, `/refresh`, `/logout` | Account access and token lifecycle. |
| Academic data | `/semesters`, `/subjects`, `/teachers` | Semesters, subjects, and teacher assignments. |
| Branches | `/branches` | Branch administration. |
| Student roster | `/admin/students` | View and import authorised students. |
| Files | Subject file routes | Upload, list, and delete subject materials. |
| Assignments | `/assignments` | Create and manage subject assignments. |
| Submissions | `/assignments/:assignmentId/submissions` | Submit work and review submissions. |
| AI chat | `/chat`, `/general-chat` | Subject-aware and general AI assistance. |

The AI microservice exposes:

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/` | Health check. |
| POST | `/ai/ingest-material` | Queue learning material ingestion. |
| POST | `/ai/chat` | Answer a subject-aware question. |
| POST | `/ai/general-chat` | Answer a general assistant conversation. |
| GET | `/ai/important-topics` | Retrieve PYQ-derived topic insights. |

AI endpoints require the internal `X-AI-Service-Key` header. User-facing application routes also enforce authentication and role/subject access checks where applicable.

## Security notes

- Keep `.env`, API keys, database credentials, and token secrets out of Git.
- Use different, high-entropy values for `ACCESS_TOKEN_SECRET` and `REFRESH_TOKEN_SECRET`.
- Use a strong administrator password and rotate credentials if they are exposed.
- Keep the AI service key private and identical only between the backend and AI service.
- Restrict database network access to trusted services and use TLS.
- Configure production CORS, cookies, and HTTPS settings for the deployed domains.
- Do not expose internal AI service endpoints directly to untrusted clients.
- Review dependency security alerts and update packages deliberately; avoid blindly applying breaking upgrades in production.

## Troubleshooting

**Backend cannot connect to MongoDB**
- Verify `MONGODB_URI`, database user credentials, and network access rules.
- Confirm the hosting service can reach the database.
- Check backend logs for the underlying connection error.

**Uploads fail**
- Verify all three Cloudinary variables.
- Check `MAX_FILE_SIZE_BYTES` and the file type.
- Confirm the backend has permission to upload to the configured Cloudinary account.

**AI assistant is unavailable**
- Confirm the FastAPI service is running and its health endpoint responds.
- Check that backend `AI_SERVICE_URL` is correct and reachable.
- Ensure `AI_SERVICE_API_KEY` matches in both services.
- Verify the Groq/Gemini API keys and the AI service logs.
- For notes-based answers, verify ingestion completed and the MongoDB vector index is configured.

**Frontend works locally but not after deployment**
- Check the latest deployment commit and build logs.
- Confirm the Vercel API rewrite points to the correct backend URL.
- Verify that the Render backend is live and its environment variables are configured.

---

## Contributing

1. Create a feature branch.
2. Make focused changes and validate the affected frontend/backend functionality.
3. Run `npm run build` and relevant syntax checks.
4. Open a pull request describing the change and how it was tested.

## License

This repository currently declares the **ISC** license in `package.json`. Add or verify a root `LICENSE` file if you intend to distribute the project under that license.
