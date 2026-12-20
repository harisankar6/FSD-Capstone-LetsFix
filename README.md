# Let'sFix

A MERN platform where customers in Kerala find verified local service providers (electrical, plumbing, AC & appliance repair, painting, home cleaning, carpentry) and book them. Providers manage services and bookings; an admin approves providers.

- **Frontend:** React 19, Vite, React Router, Redux Toolkit + RTK Query, Bootstrap 5
- **Backend:** Node.js, Express 5, MongoDB, Mongoose 9, JWT, bcryptjs, multer
- **Docs:** see [`docs/`](docs/README.md) — architecture, database, every feature with code walkthrough, API reference, Postman collection, test report, deployment guide, viva guide.

## Quick start
```bash
cd server && cp .env.example .env   # fill in MONGO_URI and JWT_SECRET etc.
npm install && npm run seed && npm run dev      # API on :5000
cd ../client && cp .env.example .env && npm install && npm run dev   # app on :5173
```
Demo logins after seeding (password `Password@123`): `customer@letsfix.com`, `provider1@letsfix.com`; admin is `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `.env`.

## Tests
`cd server && npm test` (integration tests on a separate `<db>_test` database).

![Home](docs/screenshots/01-home.png)
