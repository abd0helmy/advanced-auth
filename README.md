# 🔐 Advanced Auth — Production-Ready Authentication API

A battle-tested authentication backend built with **Node.js**, **TypeScript**, and **Express.js**. Designed with security-first principles — featuring dual JWT tokens, Google OAuth2, TOTP-based 2FA, role-based access control, and token versioning for instant revocation.

> Built by [Abdo Helmy](https://github.com/abd0helmy)

---

## 🏗️ Architecture Overview

```
Incoming Request
      │
      ▼
  Express API
      │
      ├──► Auth Middleware (JWT validation + Token Version check)
      │
      ├──► Role Guard (restrictTo: user | admin)
      │
      ├──► Zod Validation (schema enforcement)
      │
      ▼
  Controller Layer
      │
      ├──► MongoDB (Mongoose) ──► User Document
      │
      └──► Nodemailer ──► SMTP (verification / reset emails)
```

- **Token Versioning** — logout invalidates tokens instantly by incrementing a version field. No blacklist. No extra DB reads on every request.
- **Dual JWT strategy** — short-lived access tokens (15m) paired with long-lived refresh tokens (7d) stored in HttpOnly cookies.
- **Two-step 2FA setup** — secret is generated first, then verified before activation, preventing accidental lockouts.

---

## ✨ Features

- 📝 User registration with email verification (token expires in 1 day)
- 🔑 Login with dual JWT tokens (Access: 15m / Refresh: 7d)
- 🔁 Silent token refresh via HttpOnly cookie
- 🚪 Logout with instant token revocation (version-based)
- 📧 Forgot/Reset password with secure email link (expires in 15m)
- 🌐 Google OAuth2 — social login with automatic account creation
- 📱 2FA (TOTP) — authenticator app support with QR code setup
- 🛡️ Role-based access control — `user` and `admin` roles
- ✅ Zod validation on all request inputs
- 📖 Interactive Swagger docs at `/api-docs`
- 🏥 Health check endpoint at `/health`

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js + TypeScript |
| Framework | Express.js v5 |
| Database | MongoDB (Mongoose) |
| Auth Tokens | jsonwebtoken |
| Password Hashing | bcryptjs |
| Google OAuth2 | google-auth-library |
| 2FA | otplib (TOTP) + qrcode |
| Validation | Zod |
| Email | Nodemailer (SMTP) |
| Documentation | Swagger UI + swagger-jsdoc |
| Dev Server | ts-node-dev (hot reload) |

---

## 📁 Project Structure

```
src/
├── app.ts                      # Express setup & global middleware
├── server.ts                   # Entry point & DB connection
│
├── config/
│   ├── db.ts                   # MongoDB connection
│   └── swagger.ts              # OpenAPI configuration
│
├── controllers/
│   └── auth/
│       ├── auth.controller.ts  # Business logic for all auth flows
│       └── auth.schema.ts      # Zod validation schemas
│
├── models/
│   └── user.model.ts           # Mongoose User schema & model
│
├── routes/
│   ├── auth.routes.ts          # Public auth endpoints
│   ├── user.routes.ts          # Protected user endpoints
│   └── admin.routes.ts         # Admin-only endpoints
│
├── middlewares/
│   ├── auth.middleware.ts      # JWT validation + RBAC enforcement
│   └── errorHandler.ts         # Global error handler
│
├── utils/
│   ├── tokens.ts               # JWT generation & verification
│   ├── email.ts                # Nodemailer email sending
│   ├── appError.ts             # Custom AppError class
│   └── asyncHandler.ts         # Async try/catch wrapper
│
└── types/
    ├── user.types.ts           # TypeScript interfaces
    └── express.d.ts            # Express type augmentation
```

---

## ⚙️ Getting Started

### Prerequisites

- Node.js v18+
- MongoDB (local or [Atlas](https://www.mongodb.com/atlas))
- SMTP credentials (Gmail, Mailtrap, Resend, etc.)
- Google OAuth2 app ([Google Cloud Console](https://console.cloud.google.com/))

### 1. Clone the repository

```bash
git clone https://github.com/abd0helmy/advanced-auth.git
cd advanced-auth
```

### 2. Install dependencies

```bash
npm install
```

### 3. Set up environment variables

```bash
cp .env.example .env
```

### 4. Start the development server

```bash
npm run dev
```

### Scripts

```bash
npm run dev      # Start with hot reload (ts-node-dev)
npm run build    # Compile TypeScript → JavaScript
npm start        # Run compiled build (production)
```

---

## 📡 API Reference

### Health & Docs

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/health` | Health check |
| GET | `/api-docs` | Swagger interactive docs |

---

### Auth — `/api/auth`

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/register` | ❌ | Register with email & password |
| GET | `/verify-email?token=` | ❌ | Verify email address |
| POST | `/login` | ❌ | Login — returns access token + sets refresh cookie |
| POST | `/refresh-token` | ❌ | Get new access token via refresh cookie |
| POST | `/logout` | ❌ | Logout & invalidate all tokens |
| POST | `/forgot-password` | ❌ | Send password reset email |
| POST | `/reset-password?token=` | ❌ | Reset password with token |
| GET | `/google` | ❌ | Get Google OAuth authorization URL |
| GET | `/google/callback` | ❌ | Handle Google OAuth callback |
| GET | `/2fa/setup` | ✅ JWT | Generate 2FA secret & QR code |
| POST | `/2fa/verify` | ✅ JWT | Confirm & activate 2FA |

---

### User — `/api/user`

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/profile` | ✅ JWT | Get authenticated user's profile |

---

### Admin — `/api/admin`

| Method | Endpoint | Auth | Role | Description |
|--------|----------|------|------|-------------|
| GET | `/users` | ✅ JWT | `admin` | List all registered users |

**Authentication Header:**
```
Authorization: Bearer <ACCESS_TOKEN>
```

---

## 🔁 Auth Flows

```
Register:
  1. POST /register → hash password → save user (isEmailVerified: false)
  2. Send verification email with signed token
  3. GET /verify-email?token= → mark verified

Login:
  1. POST /login → verify password → check email verified
  2. If 2FA enabled → require TOTP code
  3. Issue access token (15m) + refresh token (7d, HttpOnly cookie)

Refresh:
  1. POST /refresh-token → read HttpOnly cookie
  2. Verify token + check tokenVersion matches DB
  3. Issue new access token

Logout:
  1. POST /logout → increment tokenVersion in DB
  2. Clear refresh token cookie
  3. All existing tokens immediately invalid

2FA Setup:
  1. GET /2fa/setup → generate OTP secret → save to DB (disabled)
  2. Return secret + QR code for authenticator app
  3. POST /2fa/verify → validate TOTP code → enable 2FA
```

---

## 🗃️ Database Schema

**Collection: `users`**

| Field | Type | Description |
|---|---|---|
| `email` | String (unique) | User identifier |
| `password` | String (hidden) | bcrypt hash — excluded from queries by default |
| `name` | String | Display name |
| `role` | `user` \| `admin` | Access control role |
| `isEmailVerified` | Boolean | Email verification status |
| `twoFactorEnabled` | Boolean | 2FA activation status |
| `twoFactorSecret` | String | TOTP secret for authenticator app |
| `tokenVersion` | Number | Incremented on logout to invalidate all tokens |
| `resetPasswordToken` | String | Hashed reset token |
| `resetPasswordExpires` | Date | Reset token expiry (15 minutes) |
| `authProvider` | `local` \| `google` | Registration method |
| `createdAt` | Date | Auto-generated timestamp |
| `updatedAt` | Date | Auto-updated timestamp |

---

## 🔒 Security Highlights

| Feature | Implementation |
|---|---|
| Password Hashing | bcrypt with configurable salt rounds (default: 12) |
| JWT Secrets | Separate secrets for access & refresh tokens |
| Token Revocation | Version-based — single DB field, no blacklist overhead |
| Refresh Token Storage | HttpOnly cookie — immune to XSS |
| 2FA Standard | TOTP (RFC 6238) — no SMS vulnerabilities |
| Input Validation | Zod schemas enforced on every endpoint |
| Email Enumeration | Forgot password returns identical response regardless of email existence |
| Timing Attack Mitigation | Artificial delay on sensitive endpoints |
| HTTPS Ready | Secure + SameSite=Lax cookie flags in production |
| Password Field | Excluded from all queries by default (`.select(false)`) |

---

## 📖 API Documentation

Once the server is running, open:

```
http://localhost:3000/api-docs
```

---

## 👤 Author

**Abdo Helmy**

[![GitHub](https://img.shields.io/badge/GitHub-abd0helmy-181717?style=for-the-badge&logo=github)](https://github.com/abd0helmy)

---

## 📄 License

This project is open source and available under the [MIT License](LICENSE).