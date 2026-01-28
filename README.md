# AI Chat demo
A small full-stack example application that demonstrates a database-backed, multi-user chat system with WebSocket-based streaming using FastAPI and React. Conversations and messages are persisted on the backend, while assistant responses are streamed to the frontend in real time.

## This repository is intended as:
- a learning project
- a reference implementation
- a starting point for chat-based demos or internal tools

<img src="./docs/chat_app_home.png" width="800" />

## What this app does
- Stores users implicitly via a client ID (X-Client-Id)
- Stores conversations and messages in a database
- Uses WebSockets for real-time message exchange
- Streams assistant responses token-by-token
- Exposes:
    - a WebSocket chat interface
    - a small REST API for conversations and settings
- Loads conversation history from the backend
- Allows switching users without authentication (demo mode)

## What this app is not
This is not:
- a production-ready chat platform
- a secure authentication system
- a horizontally scalable WebSocket architecture
- a full LLM platform (LLM integration is intentionally simple)
- optimized for very high user counts

It is intentionally simple and explicit.

## Why WebSocket-Based streaming chat?
### Pros
- Immediate feedback while the assistant is responding
- More natural chat UX compared to request/response APIs
- Clear example of mixing REST + WebSockets
- Good foundation for typing indicators and real-time features

### Cons
- More complex than plain HTTP APIs
- Requires careful connection and state handling
- WebSockets can be harder to scale and deploy
- Still needs persistence logic alongside real-time delivery

<img src="./docs/chat_app_admin.png" width="800" />

## Tech stack
### Backend
- FastAPI
- WebSockets
- SQLAlchemy
- SQLite (default)
- python-dotenv

### Frontend
- React (Vite)
- TypeScript
- Mantine UI
- React Router
- Native WebSocket client

## Features
- Real-time chat via WebSockets
- Streaming assistant responses
- Conversation and message persistence
- Markdown-rendered messages with syntax highlighting
- Basic global chat settings (model name, system prompt)
- Simple admin page for settings and demo users
- Client-side user switching (localStorage)

## Design notes
- REST is used for setup and persistence
- WebSockets are used only for live chat streaming
- The database remains the source of truth

## Environment variables
### Backend (.env)
```
DATABASE_URL=sqlite:///./app.db
CORS_ORIGINS=http://localhost:5173
DEMO_MODE=true
DEFAULT_MODEL=gpt-5-nano    # or whatever model you prefer
OPENAI_BASE_URL=https://api.openai.com/v1   # or e.g. https://api.deepseek.com/v1
OPENAI_API_KEY=your-openai-api-key
```

### Frontend (.env)
```
VITE_API_BASE_URL=http://localhost:8000
```

## Running the app
### Backend
```
cd backend
python -m venv venv
source venv/bin/activate   # Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

Runs at: `http://localhost:8000`

### Frontend
```
cd frontend
npm install
npm run dev
```

Runs at: `http://localhost:5173`

## Who is this for
- Developers learning WebSockets in FastAPI
- Anyone experimenting with streaming chat UIs
- Teams prototyping LLM-style chat experiences
- People who want a minimal but realistic chat architecture

## License
MIT