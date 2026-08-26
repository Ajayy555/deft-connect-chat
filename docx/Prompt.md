# MASTER BUILD PROMPT — Team Chat & User Management System
> Paste this whole file into your AI code editor (Claude Code / Cursor / etc.) as the system/context prompt. It contains the full assignment spec + production-grade additions. Build **file by file**, in the order listed under "Build Order", showing each file's full path before its code.

---

## 0. ROLE INSTRUCTION FOR THE AI CODE EDITOR
You are an experienced senior full-stack engineer (MERN + Socket.IO). Build the project described below **file by file**. For every file: print the relative path as a header, then the complete code (no placeholders, no "// rest of code"). Follow the security, performance, and UI rules strictly — do not skip them for speed. Do not use generic AI-template styling (no default purple/indigo gradients, no cookie-cutter Tailwind starter look, no emoji-heavy UI). Ask before making assumptions only if something below is genuinely ambiguous.

---

## 1. PROJECT OVERVIEW
A real-time **Team Chat & User Management System** with RBAC (Admin / Employee), built for a technical assessment. Must satisfy the original assignment 1:1, plus these approved add-ons:
- File & image upload with in-chat preview
- Voice note recording + playback in chat
- Admin-created group chats
- Message delivery + **seen/read receipts**, updated instantly via sockets
- Typing indicators, online/offline presence
- Production-grade security and query optimization
- Backend test suite (RBAC, auth, message flow)

---

## 2. TECH STACK
| Layer | Choice |
|---|---|
| Frontend | React.js (Vite) |
| Styling | Tailwind CSS with a **custom design system** (see §8) — not default Tailwind look |
| State | Zustand (auth store + chat store) |
| Backend | Node.js + Express |
| DB | MongoDB + Mongoose |
| Realtime | Socket.IO |
| Auth | JWT (access + refresh) |
| File storage | Multer (local `/uploads`) with a swappable adapter interface for S3/Cloudinary later |
| Testing | Jest + Supertest (backend) |
| Validation | Zod (or express-validator) |

---

## 3. DATABASE SCHEMA (optimized)

### User
```
{
  _id,
  name: String, required,
  email: String, required, unique, lowercase, indexed,
  password: String, required, select:false,
  role: enum['Admin','Employee'], default 'Employee', indexed,
  avatarUrl: String,
  isOnline: Boolean, default false,
  lastSeenAt: Date,
  refreshTokenHash: String, select:false,
  createdAt, updatedAt
}
```
Index: `{ email: 1 }` unique, `{ role: 1 }`.

### Conversation (1:1 or group — unify instead of separate collections)
```
{
  _id,
  type: enum['direct','group'],
  members: [ObjectId(User)], indexed,
  name: String,          // only for group
  createdBy: ObjectId(User), // admin, only for group
  lastMessage: { text, senderId, createdAt }, // denormalized for fast sidebar load
  createdAt, updatedAt
}
```
Index: `{ members: 1 }`, `{ type: 1, members: 1 }` compound for fast "my chats" query.
For direct chats, enforce a **deterministic pair key** (`[userA,userB].sort()`) with a unique index so duplicate 1:1 conversations can never be created.

### Message
```
{
  _id,
  conversationId: ObjectId(Conversation), indexed,
  senderId: ObjectId(User), indexed,
  type: enum['text','image','file','voice'],
  text: String,
  attachment: { url, mimeType, sizeBytes, durationSec (voice only) },
  seenBy: [{ userId, seenAt }],
  deliveredTo: [{ userId, deliveredAt }],
  isDeleted: Boolean, default false,
  createdAt
}
```
Index: **compound** `{ conversationId: 1, createdAt: -1 }` — this is the single most important index; it drives paginated chat history.

### Query optimization rules
- Chat history endpoint uses **cursor-based pagination** (`createdAt` cursor, not `skip/limit`), `limit(30).lean()`.
- Sidebar "conversation list" reads `lastMessage` from the denormalized field — never re-aggregates all messages.
- `.select()` only needed fields; never return `password`/`refreshTokenHash` (also enforced via `select:false` in schema).
- Use `Promise.all` for independent parallel queries (e.g., fetching user list + unread counts).

---

## 4. AUTH & RBAC

### JWT strategy
- **Access token**: 15 min expiry, sent in response body, stored in memory (Zustand), attached as `Authorization: Bearer`.
- **Refresh token**: 7 day expiry, stored as **httpOnly, secure, sameSite=strict cookie**; hashed (bcrypt) before saving to `User.refreshTokenHash`; rotated on every refresh.
- `POST /auth/refresh` issues a new access token; rotates refresh token; detects reuse of an old refresh token as a theft signal and invalidates all sessions for that user.
- `POST /auth/logout` clears cookie + wipes `refreshTokenHash`.

### Middlewares
- `authenticate` — verifies access token, attaches `req.user`.
- `authorize(...roles)` — e.g. `authorize('Admin')`, returns `403 Forbidden` with a clear JSON error if role mismatch.
- Apply `authorize('Admin')` to all `/users` write routes and group-creation routes.
- Frontend mirrors this with `<ProtectedRoute>` and `<AdminRoute>` wrapper components that redirect / show a 403 page — but the **backend check is the real gate**, frontend is UX-only.

### Socket auth
- JWT sent in the Socket.IO handshake (`auth: { token }`), verified in a socket middleware **before** `connection` fires. Reject unauthorized handshakes. Never trust a `userId` sent from the client in any event payload — always use `socket.user._id` set during handshake auth.

---

## 5. SECURITY CHECKLIST (must all be implemented)
- [ ] Passwords hashed with **bcrypt**, cost factor 12
- [ ] `helmet()` for security headers + a sane CSP
- [ ] CORS locked to the frontend origin only (no `*`)
- [ ] `express-rate-limit` on `/auth/login` (e.g. 5 req / 10 min per IP) and on message-sending sockets (flood/spam prevention)
- [ ] Input validation on every route (Zod schemas) — reject unknown fields
- [ ] `express-mongo-sanitize` to strip `$`/`.` operators from user input (NoSQL injection)
- [ ] Output escaping / React's default escaping relied on for XSS (never `dangerouslySetInnerHTML` with user content)
- [ ] File upload hardening: whitelist MIME types (`image/*`, `audio/*`, pdf/doc for files), max size (e.g. 10MB), **regenerate a random filename** (never trust client filename), store outside any executable path, serve via a controlled `/uploads` static route with correct `Content-Type`/`Content-Disposition` headers
- [ ] Centralized error-handling middleware — never leak stack traces or Mongo errors to the client in production
- [ ] All secrets in `.env`, `.env.example` committed instead, `.env` gitignored
- [ ] `req.user._id` is the **only** source of truth for "who is sending this" — never trust a `senderId` from the request body
- [ ] Refresh token rotation + reuse detection (see §4)
- [ ] HTTPS-only cookies in production (`secure: true`), `sameSite: 'strict'`

---

## 6. REST API

| Method | Path | Access | Notes |
|---|---|---|---|
| POST | /api/auth/login | Public | rate-limited |
| POST | /api/auth/refresh | Public (cookie) | rotates token |
| POST | /api/auth/logout | Authenticated | |
| POST | /api/users | Admin | create employee |
| GET | /api/users | Authenticated | list, excludes password |
| GET | /api/users/me | Authenticated | |
| DELETE | /api/users/:id | Admin | soft or hard delete, cascades cleanup |
| GET | /api/conversations | Authenticated | sidebar list, sorted by lastMessage |
| POST | /api/conversations/direct/:userId | Authenticated | get-or-create 1:1 |
| POST | /api/conversations/group | Admin | create group |
| PATCH | /api/conversations/:id/members | Admin | add/remove members |
| GET | /api/conversations/:id/messages | Authenticated (member only) | cursor-paginated |
| POST | /api/conversations/:id/messages | Authenticated (member only) | text |
| POST | /api/conversations/:id/messages/upload | Authenticated (member only) | multipart — image/file/voice |
| PATCH | /api/messages/:id/seen | Authenticated | marks seen |
| GET | /api/health | Public | uptime check |

Every conversation-scoped route re-checks **server-side** that `req.user._id` is actually a member of that conversation — this is the #1 place broken-access-control bugs happen.

---

## 7. SOCKET.IO EVENTS

| Event (client→server) | Payload | Server behavior |
|---|---|---|
| `join_conversations` | — | server auto-joins socket to a room per conversation the user is a member of |
| `send_message` | `{conversationId, type, text?, attachment?}` | validates membership → saves to DB → emits `receive_message` to the conversation room → updates `lastMessage` |
| `typing` / `stop_typing` | `{conversationId}` | broadcast to room except sender |
| `mark_seen` | `{conversationId, messageId}` | updates `seenBy`, emits `message_seen` to room so sender's tick updates instantly |

| Event (server→client) | When |
|---|---|
| `receive_message` | new message in a room the socket is in |
| `message_seen` | someone read a message |
| `user_online` / `user_offline` | presence change, broadcast globally or to relevant conversations |
| `error` | validation/auth failure on a socket action |

On `connection`: set `isOnline=true`, broadcast `user_online`. On `disconnect`: set `isOnline=false`, `lastSeenAt=now`, broadcast `user_offline`.

---

## 8. FRONTEND UI/UX DIRECTION (must NOT look AI-generated)
- Tailwind config with a **custom palette** (not default `indigo-600`/`purple` gradient combo) — pick one deliberate accent color + neutral grays, define it in `tailwind.config.js` as named tokens (`brand-500`, etc.)
- Custom font pairing (e.g. `Inter` for UI, a slightly distinct weight for headers) loaded via `@fontsource`, not default system font
- Real empty states, skeleton loaders (not spinners everywhere), subtle micro-interactions (message send animation, seen-tick fade-in) — small details, not flashy
- Icons: `lucide-react`, sized/stroked consistently — no mixed icon sets, no emoji as icons
- Chat bubbles: clear sender/receiver distinction via alignment + subtle color, not just color-inverted defaults
- Sidebar: unread badge, last-message preview, online dot, sorted by recency
- Admin dashboard: data table for employees with search/sort, confirm-dialog (not `window.confirm`) before delete
- Responsive: usable on a laptop screen at minimum; mobile-friendly is a bonus, not required by the assignment

---

## 9. FOLDER STRUCTURE (build in this order)

### Backend — `Build Order`
```
backend/
  .env.example
  package.json
  src/
    config/
      db.js
      env.js
    models/
      User.js
      Conversation.js
      Message.js
    middlewares/
      authenticate.js
      authorize.js
      errorHandler.js
      rateLimiter.js
      upload.js
      validate.js
    validators/
      auth.schema.js
      user.schema.js
      message.schema.js
    controllers/
      auth.controller.js
      user.controller.js
      conversation.controller.js
      message.controller.js
    routes/
      auth.routes.js
      user.routes.js
      conversation.routes.js
      message.routes.js
    sockets/
      index.js
      auth.socket.js
      chat.socket.js
      presence.socket.js
    utils/
      tokens.js
      apiResponse.js
      asyncHandler.js
    tests/
      auth.test.js
      rbac.test.js
      message.test.js
    app.js
    server.js
```

### Frontend — `Build Order`
```
frontend/
  index.html
  tailwind.config.js
  vite.config.js
  src/
    main.jsx
    App.jsx
    api/
      axiosInstance.js
      auth.api.js
      user.api.js
      conversation.api.js
      message.api.js
    store/
      authStore.js
      chatStore.js
    hooks/
      useSocket.js
    routes/
      ProtectedRoute.jsx
      AdminRoute.jsx
      AppRoutes.jsx
    components/
      common/
        Button.jsx
        Modal.jsx
        ConfirmDialog.jsx
        Avatar.jsx
        Skeleton.jsx
      chat/
        Sidebar.jsx
        ConversationItem.jsx
        ChatWindow.jsx
        MessageBubble.jsx
        MessageInput.jsx
        AttachmentPreview.jsx
        VoiceRecorder.jsx
        TypingIndicator.jsx
        SeenTicks.jsx
      admin/
        EmployeeTable.jsx
        CreateEmployeeModal.jsx
        CreateGroupModal.jsx
    pages/
      LoginPage.jsx
      AdminDashboard.jsx
      EmployeeDashboard.jsx
      ForbiddenPage.jsx
    styles/
      index.css
```

---

## 10. VOICE NOTE FEATURE (confirmed feasible)
Yes — implement via the browser's `MediaRecorder` API in `VoiceRecorder.jsx`: record → produce a `Blob` (webm/opus) → upload through the same `/messages/upload` endpoint as files → store `attachment.durationSec` → render with a simple `<audio>` player + waveform bar (static or `wavesurfer.js` if time allows, otherwise a plain progress-style player is fine).

---

## 11. TESTING PLAN
Backend (Jest + Supertest, against a test Mongo instance / `mongodb-memory-server`):
- `auth.test.js` — login success/failure, token issuance, refresh rotation
- `rbac.test.js` — Employee hitting Admin-only routes → expects `403`; Admin succeeds
- `message.test.js` — non-member of a conversation cannot GET/POST its messages; message persists and is retrievable after "reopening" (re-GET)

---

## 12. ASSIGNMENT REQUIREMENT ↔ IMPLEMENTATION CHECKLIST
- [ ] Admin login → JWT
- [ ] Admin creates employee → `POST /api/users`
- [ ] Admin views all employees → `GET /api/users`
- [ ] Admin deletes employee → `DELETE /api/users/:id`
- [ ] Admin views all chat messages → conversation list is unrestricted for Admin (or a dedicated `GET /api/messages/all` if the grader expects a literal endpoint — confirm wording, implement both to be safe)
- [ ] Employee login, view employees, send/receive messages, view history — all covered
- [ ] Employee cannot create/delete users or hit admin APIs → `403`
- [ ] Real-time delivery without refresh → Socket.IO `receive_message`
- [ ] Messages persisted in Mongo, visible after reopening chat → covered by cursor-paginated GET
- [ ] `/admin` route: Employee → `403 Forbidden` — both backend middleware and a frontend route guard

---

## 13. WHAT YOU (AJ) SHOULD BE ABLE TO EXPLAIN AFTERWARDS
Keep this list — you'll need to walk through these live:
1. Why access + refresh tokens (not one long-lived JWT) — and what refresh rotation/reuse detection protects against.
2. How RBAC is enforced at **three layers**: route middleware, socket handshake, and per-resource membership check (why all three matter, not just one).
3. Why the compound index `{conversationId, createdAt}` matters for chat history performance, and why cursor pagination beats `skip/limit` at scale.
4. Why `senderId`/`userId` is always taken from the verified token, never from the request body.
5. The file-upload attack surface (filename spoofing, MIME sniffing, size limits) and how each is mitigated.
6. The full send-message flow end to end: client → socket → membership check → DB write → room broadcast → seen-receipt update.