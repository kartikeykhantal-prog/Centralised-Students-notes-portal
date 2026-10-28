# Centralised Students Notes Portal

A subject-wise notes portal built with React, Node.js, Express, and MongoDB.

## Requirements

- Node.js
- MongoDB running locally, or a MongoDB connection string

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create `.env` from `.env.example` and configure the required credentials, MongoDB URI, Cloudinary credentials, and AI settings.

   ```env
   CLOUDINARY_CLOUD_NAME=your-cloud-name
   CLOUDINARY_API_KEY=your-api-key
   CLOUDINARY_API_SECRET=your-api-secret
   AI_PROVIDER=gemini
   GEMINI_API_KEY=your-google-ai-studio-key
   GEMINI_MODEL=gemini-2.0-flash
   ACCESS_TOKEN_SECRET=use-a-long-random-secret
   REFRESH_TOKEN_SECRET=use-another-long-random-secret
   ```

   Use different, long random values for both JWT secrets. Keep your real API keys and `.env` file private.

3. Start the server:

   ```bash
   npm start
   ```

4. For production mode, build the React frontend first:

   ```bash
   npm run build
   npm start
   ```

5. Open [http://localhost:3000](http://localhost:3000).

### Frontend Development

Run the frontend and backend together:

```bash
npm run dev
```

Alternatively, run the server and Vite frontend separately using `npm start` and `npm run frontend:dev`.

The React frontend is in `frontend/`. It provides Home, About, Notes, Contact, Admin, and Subject views.

## Project Structure

```text
backend/server.js          Express application
backend/models.js          MongoDB data models
backend/config/             Database, authentication, and Cloudinary setup
backend/middleware/         Authentication, uploads, and error handling
backend/routes/             API routes
backend/controllers/        API request handlers
backend/utils/              Shared helpers and AI provider functions
frontend/src/               React pages, components, styles, and API calls
frontend/dist/              Built frontend files
frontend/legacy-pages/      Older standalone HTML pages
scripts/                    Utility scripts
uploads/                    Local upload storage
Project_plan.txt            Project roadmap
.env                        Local environment settings (do not commit)
```

## Features

- Browse notes by subject.
- Admin-only note uploads and deletion.
- MongoDB note metadata with Cloudinary file storage.
- Configurable upload size through `MAX_FILE_SIZE_BYTES` (default: 10 MB).
- Student registration and login with hashed passwords.
- Short-lived access tokens and rotating refresh tokens.
- Admin role protection for uploads and deletion.
- Contact form storage.
- Subject-aware AI study assistant powered by Gemini when configured.

**Technology Stack:** React, Node.js, Express, MongoDB, Cloudinary, and Gemini AI.

## Security

- Never commit your `.env` file or real API keys.
- Use strong, unique JWT secrets.
- Configure environment variables before starting the application.
