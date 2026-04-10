# City Crisis Simulator

A fully interactive real-time web application to model and visualize cascading failures across a generated network infrastructure. 

## Features
- **FastAPI / NetworkX Backend**: High-performance backend calculating simulation ticks using Barabasi-Albert topology.
- **WebSocket Streaming**: Continuous bidirectional state sync.
- **Vanilla JS & HTML5 Canvas Frontend**: Realtime animated visualization layer running smoothly with no frameworks or heavy web-packs.
- **Micro-Animations & Interaction**: Breathing nodes, glowing active connections, pulsing control panels, and color interpolation.

---

## Running Locally

### Backend Setup
1. Navigate to the `backend` directory.
2. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
3. Run the uvicorn server:
   ```bash
   uvicorn main:app --reload --host 127.0.0.1 --port 8000
   ```

### Frontend Setup
1. Navigate to `frontend`.
2. Open `index.html` in any modern web browser or serve it simply using:
   ```bash
   python -m http.server 8080
   ```
3. Open `http://localhost:8080/index.html`
4. The dashboard should connect automatically!

---

## Deployment Guide

This project is structured for easy deployment out of the box.

### 1. Backend Deployment (Render / Railway / Fly.io)

You must deploy the backend as a standard Python Web Service. 
- **Root Directory**: Select `/backend` if your provider supports subdirectories, or copy the backend code to the root.
- **Build Command**: `pip install -r requirements.txt`
- **Start Command**: 
  ```bash
  uvicorn main:app --host 0.0.0.0 --port $PORT
  ```
_Note: $PORT is automatically injected by platforms like Render and Railway._

Once deployed, copy your secure URL, e.g., `https://city-crisis-backend.onrender.com`.

### 2. Frontend Deployment (Vercel)

Vercel makes deploying vanilla static files incredibly easy.
- Connect your GitHub repository to Vercel.
- Select the `frontend/` directory as the project root.
- Leave build settings empty (Vercel automatically detects HTML deployments).

Before deploying, make sure to add these **Environment Variables** in the Vercel dashboard:
- `BACKEND_URL`: `https://city-crisis-backend.onrender.com`
- `WS_URL`: `wss://city-crisis-backend.onrender.com/ws` (Note `wss://` instead of `https://`).

### 3. CORS Configuration
The backend currently specifies `allow_origins=["*"]` which permits Vercel immediately. For maximum security in production, you can replace `"*"` in `backend/main.py` with your active Vercel domain (e.g. `["https://my-vercel-app.vercel.app"]`).
