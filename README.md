# Deft Connect — Team Chat & User Management System

<p align="center">
  <img src="./frontend/public/logo.png" alt="Deft Connect Logo" width="80" />
</p>

<p align="center">
  A production-grade, real-time team messaging platform with Role-Based Access Control (RBAC), built as a full-stack technical assessment using the MERN stack + Socket.IO.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=white" />
  <img src="https://img.shields.io/badge/Node.js-Express-339933?style=flat-square&logo=node.js&logoColor=white" />
  <img src="https://img.shields.io/badge/MongoDB-Mongoose-47A248?style=flat-square&logo=mongodb&logoColor=white" />
  <img src="https://img.shields.io/badge/Socket.IO-4.x-010101?style=flat-square&logo=socket.io&logoColor=white" />
  <img src="https://img.shields.io/badge/JWT-Auth-000000?style=flat-square&logo=jsonwebtokens&logoColor=white" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-3.x-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" />
</p>

---

## Overview

**Deft Connect** is a real-time team collaboration platform where an **Admin** manages users and groups, and **Employees** communicate via instant messaging. The system is built with security-first principles — every critical check is enforced at the backend, with the frontend serving as a UX layer only.

> **Note:** This project intentionally contains **no location tracking, face recognition, or game mechanics**. It is a pure chat & user-management system whose UI layout is designed to be extensible for future features (such as geolocation-based features or image-based recognition) without requiring architectural changes.

---

## Features

### Authentication & Security
- **JWT dual-token strategy** — 15-minute access token (in-memory) + 7-day httpOnly refresh token (cookie)
- **Refresh token rotation** with reuse-detection (stolen token invalidates all sessions)
- **bcrypt** password hashing (cost factor 12)
- **Helmet** security headers + custom Content Security Policy
- **Rate limiting** on login (`express-rate-limit`) and message flood-control via socket (token-bucket)
- **NoSQL injection prevention** (`express-mongo-sanitize`)
- CORS locked to frontend origin only

### Role-Based Access Control (RBAC)
| Action | Admin | Employee |
|---|:---:|:---:|
| Login | ✅ | ✅ |
| View all users | ✅ | ✅ |
| Create employee account | ✅ | ❌ |
| Delete employee | ✅ | ❌ |
| Create group chat | ✅ | ❌ |
| Add/remove group members | ✅ | ❌ |
| Send & receive messages | ✅ | ✅ |
| View chat history | ✅ | ✅ |

> RBAC is enforced at **three layers**: route middleware (`authorize()`), Socket.IO handshake, and per-resource membership checks.

### Real-Time Chat (Socket.IO)
- Instant message delivery without page refresh
- **Typing indicators** broadcast to conversation members
- **Online/Offline presence** with `lastSeenAt` timestamp
- **Seen / Read receipts** — per-message `seenBy` array updated in real-time
- In-memory socket flood control (20 messages / 5 seconds per user)

### Messaging Capabilities
- Text messages
- **Image & file uploads** (Multer → Cloudinary or local `/uploads`)
- **Voice note recording** (browser `MediaRecorder` API → webm/opus upload → audio player)
- In-chat media preview

### Admin Dashboard
- Employee data table with search & sort
- Create / delete employees
- Create group conversations with any set of members
- Add/remove members from existing groups

### Performance & DB Optimizations
- **Cursor-based pagination** for chat history (no `skip/limit`)
- Denormalized `lastMessage` on `Conversation` for O(1) sidebar loads
- Compound index `{ conversationId: 1, createdAt: -1 }` on messages
- `.lean()` queries + `.select()` projections throughout
- `Promise.all` for independent parallel database reads

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18 (Vite) |
| Styling | Tailwind CSS v3 (custom design system) |
| State | Zustand (auth + chat stores) |
| Backend | Node.js + Express |
| Database | MongoDB + Mongoose |
| Realtime | Socket.IO v4 |
| Auth | JWT (access + refresh tokens) |
| File Storage | Multer → Cloudinary (or local disk fallback) |
| Validation | Zod schemas on every route |
| Testing | Jest + Supertest + `mongodb-memory-server` |
| Notifications | Firebase Cloud Messaging (FCM) |

---

## Project Structure

```
team-chat-assignment/
├── backend/
│   ├── app.js                   # Express app — middleware, routes, security
│   ├── server.js                # HTTP server + Socket.IO bootstrap
│   ├── seed.js                  # Database seed script
│   └── src/
│       ├── config/              # DB connection, env validation
│       ├── controllers/         # auth, user, conversation, message
│       ├── middlewares/         # authenticate, authorize, rateLimiter, upload, validate, errorHandler
│       ├── models/              # User, Conversation, Message, Notification
│       ├── routes/              # REST API route definitions
│       ├── services/            # Firebase, file storage adapters
│       ├── sockets/             # Socket.IO auth, chat, presence handlers
│       ├── tests/               # auth.test.js, rbac.test.js, message.test.js
│       ├── utils/               # tokens.js, apiResponse.js, asyncHandler.js
│       └── validators/          # Zod schemas (auth, user, message)
│
└── frontend/
    └── src/
        ├── api/                 # Axios instance + per-resource API modules
        ├── components/
        │   ├── admin/           # EmployeeTable, CreateEmployeeModal, CreateGroupModal
        │   ├── chat/            # Sidebar, ChatWindow, MessageBubble, MessageInput,
        │   │                    #   VoiceRecorder, TypingIndicator, SeenTicks, AttachmentPreview
        │   └── common/          # Button, Modal, ConfirmDialog, Avatar, Skeleton
        ├── hooks/               # useSocket.js
        ├── pages/               # LoginPage, AdminDashboard, EmployeeDashboard, ForbiddenPage
        ├── routes/              # ProtectedRoute, AdminRoute, AppRoutes
        ├── store/               # authStore.js, chatStore.js, notificationStore.js
        └── styles/              # Custom Tailwind design tokens
```

---

## REST API Reference

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/auth/login` | Public | Login, returns access token + sets refresh cookie |
| `POST` | `/api/auth/refresh` | Public (cookie) | Rotate refresh token, issue new access token |
| `POST` | `/api/auth/logout` | Authenticated | Clear cookie + invalidate refresh token |
| `POST` | `/api/users` | Admin | Create employee account |
| `GET` | `/api/users` | Authenticated | List all users (no passwords) |
| `GET` | `/api/users/me` | Authenticated | Current user profile |
| `DELETE` | `/api/users/:id` | Admin | Delete employee |
| `GET` | `/api/conversations` | Authenticated | Sidebar list, sorted by last message |
| `POST` | `/api/conversations/direct/:userId` | Authenticated | Get-or-create 1:1 conversation |
| `POST` | `/api/conversations/group` | Admin | Create group conversation |
| `PATCH` | `/api/conversations/:id/members` | Admin | Add/remove group members |
| `GET` | `/api/conversations/:id/messages` | Member only | Cursor-paginated message history |
| `POST` | `/api/conversations/:id/messages` | Member only | Send text message |
| `POST` | `/api/conversations/:id/messages/upload` | Member only | Upload image / file / voice note |
| `PATCH` | `/api/messages/:id/seen` | Authenticated | Mark message as seen |
| `GET` | `/api/health` | Public | Health check |

---

## Socket.IO Events

### Client → Server
| Event | Payload | Description |
|---|---|---|
| `join_conversations` | — | Auto-join all conversation rooms |
| `send_message` | `{ conversationId, type, text?, attachment? }` | Send a message |
| `typing` | `{ conversationId }` | Broadcast typing indicator |
| `stop_typing` | `{ conversationId }` | Stop typing indicator |
| `mark_seen` | `{ conversationId, messageId }` | Mark single message seen |
| `mark_conversation_seen` | `{ conversationId }` | Mark all unread messages seen |

### Server → Client
| Event | When |
|---|---|
| `receive_message` | New message in a conversation room |
| `message_seen` | A member read a message |
| `conversation_seen` | All messages marked seen |
| `typing` / `stop_typing` | Presence of typing in a conversation |
| `user_online` / `user_offline` | Presence change |
| `error` | Validation/auth failure on a socket action |

---

## Getting Started

### Prerequisites
- Node.js ≥ 18
- MongoDB (local or Atlas URI)
- Cloudinary account *(optional — falls back to local disk storage)*

### 1. Clone & Install

```bash
git clone https://github.com/<your-username>/team-chat-assignment.git
cd team-chat-assignment

# Backend
cd backend && npm install

# Frontend
cd ../frontend && npm install
```

### 2. Environment Variables

```bash
# backend/.env  (copy from .env.example)
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb://localhost:27017/team-chat
JWT_ACCESS_SECRET=<your-long-random-secret>
JWT_REFRESH_SECRET=<your-long-random-secret>
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d
FRONTEND_ORIGIN=http://localhost:5173
BCRYPT_ROUNDS=12

# Optional — Cloudinary (auto-switches from local disk if provided)
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
```

```bash
# frontend/.env
VITE_API_URL=http://localhost:5000/api
VITE_SOCKET_URL=http://localhost:5000
```

### 3. Seed the Database

```bash
cd backend
node seed.js
```

This creates a default Admin account:
- **Email:** `admin@teamchat.com`
- **Password:** `Admin@1234`

### 4. Run

```bash
# Terminal 1 — Backend
cd backend && npm run dev

# Terminal 2 — Frontend
cd frontend && npm run dev
```

Open [http://localhost:5173](http://localhost:5173)

### 5. Run Tests

```bash
cd backend && npm test
```

Tests use `mongodb-memory-server` — no live DB required.

---

## Security Highlights

- Passwords hashed with **bcrypt** (cost 12); never stored in plain text
- Refresh tokens **hashed before DB storage**; reuse triggers full session wipe
- `req.user._id` is the **only** source of truth for sender identity — `senderId` from request body is never trusted
- File uploads: MIME whitelist, 10 MB limit, **randomized filenames** (UUID), served via controlled static route
- All secrets in `.env` (gitignored); `.env.example` committed for reference
- Centralized error handler — no stack traces or Mongo errors leak to the client in production

---

## License

MIT
