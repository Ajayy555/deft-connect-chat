# App Deft Connect — Real-time Collaboration & User Management System

> A production-grade full-stack real-time collaboration application built for team messaging.  
> Implements Role-Based Access Control (RBAC), multi-tab presence synchronization, real-time notifications, file uploads, voice notes, and group chats with dynamic member administration.

---

## Table of Contents

- [Overview](#overview)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [Security](#security)
- [Database Design](#database-design)
- [API Reference](#api-reference)
- [Socket.IO Events](#socketio-events)
- [Getting Started](#getting-started)
- [Deployment Guide](#deployment-guide)
- [Project Structure](#project-structure)
- [Testing](#testing)

---

## Overview

App Deft Connect is a secure, real-time team collaboration platform with role-based access control (RBAC). It supports two primary roles:

| Role | Capabilities |
|---|---|
| **Admin** | Access workspace · Create/delete employees · Create groups · Manage group members · View all conversations |
| **Employee** | Access workspace · View employee directory · Send/receive direct & group messages · Custom profiles |

### Key System Enhancements

- 👥 **Group Member Administration:** Admins can dynamically add or remove members in existing groups in real-time.
- 🔔 **Real-Time Group Notifications:** Dynamic badge updates and interactive toast banners trigger instantly when a user is added to a group.
- ⚡ **Multi-Instance Presence Debounce:** A 3-second server-side debounce logic prevents status flickering and duplicate online toasts when a user refreshes or switches tabs.
- 🚀 **View-Switching on Interaction:** Clicking on a toast banner or notification bell dropdown automatically switches the dashboard view to focus on the selected conversation.
- 🔐 **Instant Deletion Session Termination:** If an Admin deletes a user account, the user is instantly kicked out of their active session, logged out, and redirected to the login screen.
- 🔒 **Secure Service Worker:** Service worker credential exposure is eliminated; credentials are passed dynamically via query parameters on registration.
- 💬 **Smart Notification Suppression:** Chat message notifications are suppressed if a user is actively online in the workspace (only group add invites trigger notification banners).

---

## Tech Stack

| Layer | Technology | Reason |
|---|---|---|
| **Frontend** | React 18 + Vite | Fast HMR, modern hooks, responsive layout |
| **Styling** | Vanilla CSS (Tailwind) | Curated color system (Deep Teal & Slate) |
| **State** | Zustand | Minimal boilerplate, reactive cross-component sync |
| **Backend** | Node.js + Express | Highly scalable REST API routing |
| **Database** | MongoDB Atlas | Flexible document model with cursor indexing |
| **Real-time** | Socket.IO | Persistent bi-directional channels, room support |
| **Auth** | Bearer JWT + Refresh Cookie | Stateless access tokens + rotated HTTP-only refresh tokens |
| **File storage** | Cloudinary | Auto-optimized CDN delivery for images/voice/files |

---

## Architecture

```
┌─────────────────────────┐         ┌──────────────────────────────────┐
│      Browser Client     │  REST   │          Express Server          │
│   React 18 + Zustand    │◄───────►│  Routes → Middlewares → Control  │
│  Socket.IO (Auto Room)  │         │                                  │
│                         │  WS     │         Socket.IO Server         │
│                         │◄───────►│  Auth → Chat → Presence handlers │
└─────────────────────────┘         └──────────────┬───────────────────┘
                                                   │ Mongoose ODM
                                                   ▼
                                         ┌──────────────────┐
                                         │  MongoDB Atlas   │
                                         │  Users           │
                                         │  Conversations   │
                                         │  Messages        │
                                         └──────────────────┘
```

---

## Security

- **Password Hashing:** `bcryptjs` with cost factor **12**.
- **Admin Privilege Restriction:** Main user CRUD (`GET /api/users`) is protected by `authorize('Admin')`. Workspace chats use `/api/users/workspace` which hides administrative fields.
- **Refresh Token Rotation:** Rotating HTTP-only, secure, SameSite=Strict cookies. Presenting an already-used refresh token triggers a security wipe of all sessions.
- **Sender Validation:** Senders are always populated from `req.user._id` or `socket.user._id` — payloads trying to spoof user identities are discarded.
- **File Security:** UUID filename regeneration, strict MIME whitelisting, and a 10MB file limit.

---

## API Reference

| Method | Path | Access | Description |
|---|---|---|---|
| `POST` | `/api/auth/login` | Public | Login, sets rotated HTTP-Only refresh cookie |
| `POST` | `/api/auth/refresh` | Cookie | Silent access token rotation |
| `POST` | `/api/auth/logout` | Authenticated | Revokes refresh token, clears cookie |
| `POST` | `/api/users` | **Admin** | Create new employee profile |
| `GET` | `/api/users` | **Admin** | List all registered users (admin panel) |
| `GET` | `/api/users/workspace` | Authenticated | Fetch clean directory list for direct messaging |
| `DELETE` | `/api/users/:id` | **Admin** | Remove user (emits `user_deleted` and cascades) |
| `GET` | `/api/conversations` | Authenticated | Sidebar active chats list |
| `POST` | `/api/conversations/direct/:userId` | Authenticated | Fetch or create a direct chat (emits `new_conversation` room sync) |
| `POST` | `/api/conversations/group` | **Admin** | Create group chat |
| `PATCH` | `/api/conversations/:id/members` | **Admin** | Dynamic update (add/remove) of group members |
| `GET` | `/api/conversations/:id/messages` | Member | Paginated chat history cursor (`?before=<ISO date>`) |
| `POST` | `/api/conversations/:id/messages` | Member | Send text |
| `POST` | `/api/conversations/:id/messages/upload` | Member | Upload image/file/voice notes |

---

## Getting Started

### Local Setup

1. **Install Dependencies:**
   ```bash
   # Backend
   cd backend
   npm install

   # Frontend
   cd ../frontend
   npm install
   ```

2. **Database Setup:**
   Ensure MongoDB is running locally on port `27017` or prepare your MongoDB Atlas connection string.

3. **Seeding Admin:**
   Run `node seed.js` inside the `/backend` folder to generate the initial seed user:
   - **Email:** `admin@teamchat.com`
   - **Password:** `Admin@1234`

4. **Environment Configuration:**
   Configure `backend/.env` with your values (port, secrets, MongoDB URI, Cloudinary).

5. **Start Dev Servers:**
   ```bash
   # Backend (http://localhost:5000)
   npm run dev

   # Frontend (http://localhost:5173 / http://localhost:5174)
   npm run dev
   ```

---

## Deployment Guide

### 1. Backend Deployment (Render)
Render is an excellent platform for hosting Node.js + Express + Socket.IO servers.

1. **Create Web Service:**
   - Log in to [Render](https://render.com/) and click **New > Web Service**.
   - Connect your GitHub repository.
2. **Build & Start Settings:**
   - **Root Directory:** `backend`
   - **Build Command:** `npm install`
   - **Start Command:** `node server.js`
3. **Environment Variables:**
   Add these keys under the **Environment** tab:
   - `PORT`: `5000` or leave it to Render default
   - `NODE_ENV`: `production`
   - `MONGO_URI`: Your MongoDB Atlas cluster connection string
   - `FRONTEND_ORIGIN`: Your frontend Vercel URL (e.g. `https://your-frontend-app.vercel.app`)
   - `JWT_ACCESS_SECRET`: Generate a secure secret string
   - `JWT_REFRESH_SECRET`: Generate a secure secret string
   - `CLOUDINARY_CLOUD_NAME`: (Optional for file uploads)
   - `CLOUDINARY_API_KEY`: (Optional)
   - `CLOUDINARY_API_SECRET`: (Optional)

### 2. Frontend Deployment (Vercel)
Vercel is the recommended environment for high-performance React deployment.

1. **Connect Repository:**
   - Go to [Vercel](https://vercel.com/) and click **Add New > Project**.
   - Select your repository.
2. **Framework & Root Settings:**
   - **Framework Preset:** `Vite`
   - **Root Directory:** `frontend`
3. **Environment Variables:**
   Add the following environment variable to link to your backend server:
   - **Name:** `VITE_BACKEND_URL`
   - **Value:** `https://your-backend-app.onrender.com` (Your Render deployment URL without a trailing slash)
4. **Configure Redirects (Vite SPA compatibility):**
   Create a `vercel.json` file inside the `frontend` folder to handle routing fallbacks properly:
   ```json
   {
     "rewrites": [
       { "source": "/(.*)", "destination": "/index.html" }
     ]
   }
   ```
5. **Deploy:** Click **Deploy**. Vercel will build the project and host the static files.

---

## Testing

Backend test suites cover RBAC security and messaging flows:
```bash
cd backend
npm test
```

*Developed for App Deft Connect Technical Assessment · 2026*
