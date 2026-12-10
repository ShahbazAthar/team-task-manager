# Team Task Manager

A team task manager with a responsive web frontend and a FastAPI backend for managing projects and assigned work.

## Features
- JWT Authentication (Signup/Login)
- Project creation and management
- Task assignment and tracking
- Role-Based Access Control (RBAC)
- Dashboard (total, completed, pending, overdue tasks)
- Responsive browser interface served by FastAPI at `/`

## Tech Stack
- FastAPI
- SQLAlchemy
- SQLite
- Uvicorn

## API Endpoints
- POST /signup
- POST /login
- GET /me
- POST /projects
- GET /projects
- POST /tasks
- GET /tasks
- PATCH /tasks/{task_id}
- GET /dashboard

## Live Demo
https://web-production-52cd7.up.railway.app  
https://web-production-52cd7.up.railway.app/docs

## Run Locally
```bash
pip install -r requirements.txt
uvicorn main:app --reload
```

Open http://127.0.0.1:8000 to use the frontend. The interactive API documentation remains available at http://127.0.0.1:8000/docs.
