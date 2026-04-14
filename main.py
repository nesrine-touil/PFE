"""
JETTY Production Control System
================================
Entry point reference for this project.

Services:
  Backend  (Node.js/Express) : node server/server.js          → http://localhost:8080
  Frontend (React/Vite)      : cd frontend && npm run dev      → http://localhost:3000
  AI Service (FastAPI)       : cd ai-service && uvicorn main:app --host 0.0.0.0 --port 8000

Demo Pipeline:
  curl -X POST http://localhost:8080/api/import-from-oracle           # real Oracle
  curl -X POST http://localhost:8080/api/import-from-oracle?demo=true # simulated

See README.md for full setup instructions.
"""

if __name__ == "__main__":
    print("JETTY Production Control System")
    print("See README.md for startup instructions.")
    print()
    print("Quick start:")
    print("  Terminal 1: node server/server.js")
    print("  Terminal 2: cd frontend && npm run dev")
    print("  Terminal 3: cd ai-service && uvicorn main:app --host 0.0.0.0 --port 8000")
