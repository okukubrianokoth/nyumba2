# 🏠 Nyumba v2 — Full-Stack Kenya Rental Platform

**Owner:** Okuku Brian Okoth · okukubrian743@gmail.com  
**Stack:** React 18 · Node.js/Express · PostgreSQL · Socket.IO · Docker

---

## 📁 Project Structure

```
nyumba2/
├── client/                    ← React 18 frontend
│   ├── public/index.html
│   └── src/
│       ├── App.jsx            ← Router + providers
│       ├── index.js           ← Entry point
│       ├── index.css          ← Design tokens + globals
│       ├── context/
│       │   ├── AuthContext.jsx   ← Global auth state
│       │   └── SocketContext.jsx ← Socket.IO connection
│       ├── services/
│       │   └── api.js            ← Axios + all API helpers
│       ├── components/
│       │   ├── ui/index.jsx      ← Button, Input, Modal, Tabs…
│       │   ├── layout/Navbar.jsx
│       │   ├── property/
│       │   │   ├── PropertyCard.jsx
│       │   │   └── SearchBar.jsx
│       │   └── auth/ProtectedRoute.jsx (+ SavedHomes, Viewings)
│       └── pages/
│           ├── HomePage.jsx      ← Full hero, listings, trust, footer
│           ├── BrowsePage.jsx    ← Search + sidebar filters + pagination
│           ├── PropertyPage.jsx  ← Full detail, gallery, contact
│           ├── AuthPages.jsx     ← Login + Register with OTP
│           ├── MessagesPage.jsx  ← Real-time chat with Socket.IO
│           ├── DashboardPage.jsx ← Landlord & tenant dashboards
│           ├── AddPropertyPage.jsx ← 6-step wizard
│           ├── AgreementsPage.jsx  ← Create, sign, reject
│           ├── AdminPage.jsx     ← KYC, listings, flags, users
│           └── UtilityPages.jsx  ← KYC, Notifications, MyListings, Settings
│
├── server/                    ← Node.js backend
│   └── src/
│       ├── index.js           ← Express + Socket.IO + cron
│       ├── config/
│       │   ├── database.js    ← PostgreSQL pool
│       │   ├── migrate.js     ← Full schema migration
│       │   └── seed.js        ← Admin + sample data
│       ├── routes/index.js    ← All API routes
│       ├── middleware/auth.js ← JWT + role-based auth
│       ├── controllers/
│       │   ├── auth.js        ← Register, login, OTP, refresh
│       │   ├── properties.js  ← CRUD, search, save, flag, review
│       │   ├── messages.js    ← Chat, viewings, notifications
│       │   ├── agreements.js  ← Create, sign, reject
│       │   └── users.js       ← Profiles, dashboard, admin ops
│       └── services/
│           └── email.js       ← Nodemailer email templates
│
├── docker-compose.yml
├── nginx.conf
└── README.md
```

---

## 🚀 Local Development Setup

### 1. Prerequisites
- Node.js 18+
- PostgreSQL 14+
- npm

### 2. Backend Setup

```bash
cd server
npm install
cp .env.example .env
# Edit .env — fill in DATABASE_URL + SMTP_PASS at minimum
```

### 3. Create PostgreSQL Database

```sql
-- In psql or pgAdmin:
CREATE DATABASE nyumba_db;
CREATE USER nyumba_user WITH PASSWORD 'yourpassword';
GRANT ALL PRIVILEGES ON DATABASE nyumba_db TO nyumba_user;
```

### 4. Run Migration & Seed

```bash
cd server
node src/config/migrate.js   # creates all tables
node src/config/seed.js      # seeds admin + 6 sample listings
```

### 5. Start Backend

```bash
npm run dev    # nodemon, auto-restarts on changes
# Server: http://localhost:5000
# Health:  http://localhost:5000/api/health
```

### 6. Frontend Setup

```bash
cd client
cp .env.example .env
npm install
npm start      # React dev server at http://localhost:3000
```

Edit `client/.env` and set `REACT_APP_GOOGLE_CLIENT_ID` if you want Google login enabled.

The React app proxies `/api` and `/socket.io` to `localhost:5000` automatically.

---

## 🐳 Production (Docker)

```bash
# Copy and configure environment
cp server/.env.example .env
cp client/.env.example client/.env
# Edit server/.env and client/.env
# Add your Google OAuth client ID to GOOGLE_CLIENT_ID and REACT_APP_GOOGLE_CLIENT_ID if you want Google login enabled.
# Make sure your Google OAuth client includes the development origin in allowed JavaScript origins,
# e.g. http://localhost:3000 and/or http://192.168.1.232:3000 if you are testing from your local network.

# Build React frontend
cd client && npm install && npm run build && cd ..

# Start all services
docker-compose up -d

# First-time DB setup
docker exec nyumba2_api node src/config/migrate.js
docker exec nyumba2_api node src/config/seed.js
```

Services:
- **Nginx** → port 80/443 (serves React + proxies API)
- **API** → port 5000 (internal)
- **PostgreSQL** → port 5432

---

## 🔑 Default Admin Account

| Field    | Value                        |
|----------|------------------------------|
| Phone    | +254700000000                |
| Password | NyumbaAdmin2024!             |
| Email    | okukubrian743@gmail.com      |
| Role     | admin                        |

---

## 🌐 Full API Reference

### Auth `/api/auth`
| Method | Route              | Description                  |
|--------|--------------------|------------------------------|
| POST   | /register          | Register tenant or landlord  |
| POST   | /login             | Login with phone + password  |
| POST   | /verify-otp        | Verify 6-digit OTP           |
| POST   | /resend-otp        | Resend OTP                   |
| POST   | /refresh           | Refresh access token         |
| POST   | /logout            | Revoke refresh token         |
| GET    | /me                | Current user (auth required) |
| PUT    | /password          | Change password              |
| POST   | /kyc               | Upload KYC documents         |

### Properties `/api/properties`
| Method | Route              | Description                         |
|--------|--------------------|-------------------------------------|
| GET    | /                  | List/search (filters via params)    |
| GET    | /neighborhoods     | Neighborhood stats                  |
| GET    | /saved             | My saved properties (auth)          |
| GET    | /mine              | Landlord's own listings (auth)      |
| GET    | /:id               | Property detail                     |
| POST   | /                  | Create listing (landlord)           |
| PUT    | /:id               | Update listing                      |
| DELETE | /:id               | Deactivate listing                  |
| POST   | /:id/save          | Save / unsave                       |
| POST   | /:id/flag          | Flag as suspicious                  |
| POST   | /:id/review        | Submit review                       |
| POST   | /:id/images        | Upload photos (multipart)           |

### Messages `/api/messages`
| Method | Route                          | Description              |
|--------|--------------------------------|--------------------------|
| GET    | /conversations                 | All conversations        |
| GET    | /conversations/:id             | Messages in conversation |
| POST   | /start                         | Start a conversation     |
| POST   | /conversations/:id/send        | Send message             |
| POST   | /viewing                       | Request viewing          |
| PUT    | /viewing/:id                   | Confirm/cancel viewing   |
| GET    | /notifications (via notifs API)| Get notifications        |

### Agreements `/api/agreements`
| Method | Route          | Description                  |
|--------|----------------|------------------------------|
| GET    | /              | List my agreements           |
| GET    | /:id           | Agreement detail             |
| POST   | /              | Create agreement (landlord)  |
| PUT    | /:id           | Edit agreement               |
| POST   | /:id/sign      | Sign (either party)          |
| POST   | /:id/reject    | Reject                       |

### Users `/api/users`
| Method | Route              | Description          |
|--------|--------------------|----------------------|
| GET    | /:id               | Public profile       |
| PUT    | /me                | Update my profile    |
| POST   | /me/avatar         | Upload avatar        |
| GET    | /me/dashboard      | Dashboard stats      |

### Notifications `/api/notifications`
| Method | Route  | Description        |
|--------|--------|--------------------|
| GET    | /      | List notifications |
| POST   | /read  | Mark all read      |

### Admin `/api/admin` (admin role only)
| Method | Route                          | Description             |
|--------|--------------------------------|-------------------------|
| GET    | /dashboard                     | Stats + recent users    |
| GET    | /users                         | List users              |
| POST   | /kyc/:userId                   | Approve/reject KYC      |
| GET    | /kyc/pending                   | Pending KYC queue       |
| GET    | /listings/pending              | Pending listing reviews |
| POST   | /listings/:propertyId          | Approve/reject listing  |
| GET    | /flags                         | Flagged properties      |
| POST   | /flags/:propertyId/resolve     | Resolve flag            |
| POST   | /users/:userId/ban             | Ban/unban user          |

---

## 🔌 Socket.IO Events

| Event          | Direction       | Description            |
|----------------|-----------------|------------------------|
| conv:join      | Client→Server   | Join conversation room |
| conv:leave     | Client→Server   | Leave room             |
| msg:send       | Client→Server   | Send message           |
| msg:new        | Server→Client   | New message received   |
| msg:typing     | Both            | Typing indicator       |
| msg:read       | Both            | Mark messages read     |
| notification:new | Server→Client | Push notification      |
| user:online    | Server→Client   | User came online       |
| user:offline   | Server→Client   | User went offline      |

---

## 📧 Email Templates

All sent via Gmail SMTP (okukubrian743@gmail.com):
- Welcome email (tenant + landlord variants)
- OTP verification code
- KYC approved / rejected
- New message notification
- Viewing request confirmation
- Agreement sent to tenant
- Agreement signed notification

---

## 🛡️ Security

- JWT access tokens (7d) + refresh tokens (30d) with rotation
- bcrypt password hashing (12 rounds)
- Rate limiting — 150 req/15min global, 15 on auth routes
- Helmet security headers
- CORS restricted to FRONTEND_URL in production
- Input validation on all POST/PUT routes (express-validator)
- Role-based access: tenant / landlord / admin
- OTP: 6-digit, 10-min expiry, 5-attempt lockout, max 3/hour
- Auto-flag trigger: 3 community flags → listing hidden automatically
- File upload: type + size validation, UUID filenames

---

## ⏰ Cron Jobs

| Schedule      | Job                                     |
|---------------|-----------------------------------------|
| Every hour    | Delete expired/used OTPs                |
| Daily 3am     | Delete expired/revoked refresh tokens   |
| Daily 6am     | Expire agreements past deadline         |

---

## 🎨 Design System

CSS variables (in `index.css`):
```
--earth:       #1a1208   (primary dark)
--terracotta:  #C4552A   (primary brand)
--gold:        #D4A853   (accent)
--cream:       #F5ECD7   (background light)
--sage:        #5C7A5A   (success/verified)
--sky:         #4A7FA5   (info)
--text-muted:  #7A6855   (secondary text)
```

Fonts:
- **Playfair Display** — headings, prices, brand name
- **DM Sans** — all body text, UI elements
