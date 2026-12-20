// Integration tests. They run against a SEPARATE database (<name>_itest) and
// create uniquely named data, so your real data is never touched.
import "dotenv/config";
process.env.MONGO_URI = process.env.MONGO_URI.replace(/\/([^/?]+)(\?|$)/, "/$1_itest$2");
process.env.NODE_ENV = "test";

import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import request from "supertest";
import app from "../app.js";
import User from "../models/User.js";
import { todayIST } from "../utils/dates.js";

const run = Date.now().toString(36);
const api = request(app);
const ctx = {};
const addDays = (n) => new Date(new Date(todayIST() + "T00:00:00Z").getTime() + n * 86400e3).toISOString().slice(0, 10);
const auth = (t) => ({ Authorization: `Bearer ${t}` });

before(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  await Promise.all(mongoose.modelNames().map((m) => mongoose.model(m).syncIndexes()));
  await User.create({ name: "Admin", email: `admin.${run}@test.com`, phone: "9999999999", passwordHash: await bcrypt.hash("secret12", 10), role: "admin" });
});
after(async () => mongoose.disconnect());

const phone = (i) => `9${String(800000000 + i)}`;

test("registration validates input and blocks admin role", async () => {
  const base = { name: "Cust", email: `cust.${run}@test.com`, phone: phone(1), password: "secret12" };
  assert.equal((await api.post("/api/auth/register").send({ ...base, password: "123" })).status, 400);
  assert.equal((await api.post("/api/auth/register").send({ ...base, role: "admin" })).status, 400);
  assert.equal((await api.post("/api/auth/register").send({ ...base, email: "bad" })).status, 400);
  const ok = await api.post("/api/auth/register").send(base);
  assert.equal(ok.status, 201);
  assert.equal(ok.body.user.passwordHash, undefined);
  ctx.customer = ok.body.token;
  assert.equal((await api.post("/api/auth/register").send(base)).status, 409);
});

test("login uses one error for bad email and bad password; /me needs a token", async () => {
  const a = await api.post("/api/auth/login").send({ email: `cust.${run}@test.com`, password: "wrong-pass" });
  const b = await api.post("/api/auth/login").send({ email: "nobody@test.com", password: "wrong-pass" });
  assert.equal(a.status, 401);
  assert.equal(a.body.message, b.body.message);
  assert.equal((await api.get("/api/auth/me")).status, 401);
  assert.equal((await api.get("/api/auth/me").set(auth("fake"))).status, 401);
  assert.equal((await api.get("/api/auth/me").set(auth(ctx.customer))).body.user.role, "customer");
  const admin = await api.post("/api/auth/login").send({ email: `admin.${run}@test.com`, password: "secret12" });
  assert.equal(admin.status, 200);
  ctx.admin = admin.body.token;
});

test("role-based access: only admin creates categories and lists users", async () => {
  const body = { name: `Cat ${run}`, slug: `cat-${run}` };
  assert.equal((await api.post("/api/categories").set(auth(ctx.customer)).send(body)).status, 403);
  const created = await api.post("/api/categories").set(auth(ctx.admin)).send(body);
  assert.equal(created.status, 201);
  ctx.category = created.body.data._id;
  assert.equal((await api.post("/api/categories").set(auth(ctx.admin)).send(body)).status, 409);
  assert.equal((await api.get("/api/admin/users").set(auth(ctx.customer))).status, 403);
  assert.equal((await api.get("/api/admin/users").set(auth(ctx.admin))).status, 200);
});

test("provider profile, approval gate, and service CRUD", async () => {
  const p = await api.post("/api/auth/register").send({ name: "Prov", email: `prov.${run}@test.com`, phone: phone(2), password: "secret12", role: "provider" });
  ctx.provider = p.body.token;
  assert.equal((await api.post("/api/services").set(auth(ctx.provider)).send({ category: ctx.category, title: "x", price: 100 })).status, 400); // no profile yet
  const prof = await api.put("/api/providers/me").set(auth(ctx.provider)).send({ businessName: `Fix It ${run}`, district: "Ernakulam", locality: "Kakkanad", experienceYears: 4 });
  assert.equal(prof.status, 201);
  ctx.profile = prof.body.data._id;

  const svc = await api.post("/api/services").set(auth(ctx.provider)).send({ category: ctx.category, title: `Fix ${run}`, description: "desc", price: 500 });
  assert.equal(svc.status, 201);
  ctx.service = svc.body.data._id;
  assert.equal((await api.post("/api/services").set(auth(ctx.customer)).send({ category: ctx.category, title: "x", price: 1 })).status, 403);

  // Pending provider must not be visible or bookable.
  const hidden = await api.get(`/api/services?q=Fix ${run}`);
  assert.equal(hidden.body.pagination.total, 0);
  const early = await api.post("/api/bookings").set(auth(ctx.customer)).send({
    service: ctx.service, scheduledDate: addDays(2), timeSlot: "09:00-11:00", address: "12 Test Street, Kochi", problemDescription: "Broken",
  });
  assert.equal(early.status, 400);

  assert.equal((await api.patch(`/api/admin/providers/${ctx.profile}/verification`).set(auth(ctx.admin)).send({ status: "rejected" })).status, 400); // reason needed
  const ok = await api.patch(`/api/admin/providers/${ctx.profile}/verification`).set(auth(ctx.admin)).send({ status: "approved" });
  assert.equal(ok.body.data.verificationStatus, "approved");
});

test("public search, filters, sort and pagination", async () => {
  const all = await api.get(`/api/services?q=${run}`);
  assert.equal(all.body.pagination.total, 1);
  assert.equal(all.body.data[0].provider.district, "Ernakulam");
  assert.equal((await api.get(`/api/services?q=${run}&minPrice=600`)).body.pagination.total, 0);
  assert.equal((await api.get(`/api/services?q=${run}&maxPrice=600&district=ernakulam`)).body.pagination.total, 1);
  assert.equal((await api.get(`/api/services?q=${run}&district=Kollam`)).body.pagination.total, 0);
  assert.equal((await api.get(`/api/services?q=${run}&category=cat-${run}&sort=price_asc&limit=1`)).body.data.length, 1);
  const provs = await api.get(`/api/providers?q=${run}&category=cat-${run}`);
  assert.equal(provs.body.pagination.total, 1);
  assert.equal(provs.body.data[0].minPrice, 500);
});

test("booking rules: validation, snapshot price, double booking, privacy, status flow", async () => {
  const body = { service: ctx.service, scheduledDate: addDays(3), timeSlot: "09:00-11:00", address: "12 Test Street, Kochi", problemDescription: "Broken tap" };
  assert.equal((await api.post("/api/bookings").set(auth(ctx.customer)).send({ ...body, scheduledDate: addDays(-1) })).status, 400);
  assert.equal((await api.post("/api/bookings").set(auth(ctx.customer)).send({ ...body, timeSlot: "03:00-04:00" })).status, 400);
  assert.equal((await api.post("/api/bookings").set(auth(ctx.customer)).send({ ...body, service: "64b000000000000000000000" })).status, 404);
  assert.equal((await api.post("/api/bookings").set(auth(ctx.provider)).send(body)).status, 403);

  const made = await api.post("/api/bookings").set(auth(ctx.customer)).send(body);
  assert.equal(made.status, 201);
  assert.equal(made.body.data.priceAtBooking, 500);
  ctx.booking = made.body.data._id;
  assert.equal((await api.post("/api/bookings").set(auth(ctx.customer)).send(body)).status, 409);

  // price change must not alter the old booking
  await api.put(`/api/services/${ctx.service}`).set(auth(ctx.provider)).send({ price: 900 });
  assert.equal((await api.get(`/api/bookings/${ctx.booking}`).set(auth(ctx.customer))).body.data.priceAtBooking, 500);

  // provider cannot see the address until accepting
  const before = await api.get("/api/bookings/provider").set(auth(ctx.provider));
  assert.match(before.body.data[0].address, /Hidden/);

  // invalid transitions
  assert.equal((await api.patch(`/api/bookings/${ctx.booking}/status`).set(auth(ctx.provider)).send({ status: "completed" })).status, 400);
  assert.equal((await api.patch(`/api/bookings/${ctx.booking}/status`).set(auth(ctx.customer)).send({ status: "accepted" })).status, 400);

  assert.equal((await api.patch(`/api/bookings/${ctx.booking}/status`).set(auth(ctx.provider)).send({ status: "accepted" })).status, 200);
  const after = await api.get("/api/bookings/provider").set(auth(ctx.provider));
  assert.match(after.body.data[0].address, /Test Street/);

  // review not allowed until completed
  assert.equal((await api.post("/api/reviews").set(auth(ctx.customer)).send({ booking: ctx.booking, rating: 5 })).status, 400);

  for (const s of ["in_progress", "completed"]) {
    assert.equal((await api.patch(`/api/bookings/${ctx.booking}/status`).set(auth(ctx.provider)).send({ status: s })).status, 200);
  }
  assert.equal((await api.patch(`/api/bookings/${ctx.booking}/status`).set(auth(ctx.provider)).send({ status: "pending" })).status, 400); // final
});

test("reviews: one per booking, rating recalculated, others cannot see my booking", async () => {
  assert.equal((await api.post("/api/reviews").set(auth(ctx.customer)).send({ booking: ctx.booking, rating: 9 })).status, 400);
  assert.equal((await api.post("/api/reviews").set(auth(ctx.customer)).send({ booking: ctx.booking, rating: 4, comment: "Good" })).status, 201);
  assert.equal((await api.post("/api/reviews").set(auth(ctx.customer)).send({ booking: ctx.booking, rating: 5 })).status, 409);

  const detail = await api.get(`/api/providers/${ctx.profile}`);
  assert.equal(detail.body.data.profile.ratingAverage, 4);
  assert.equal(detail.body.data.profile.ratingCount, 1);

  const other = await api.post("/api/auth/register").send({ name: "Other", email: `other.${run}@test.com`, phone: phone(3), password: "secret12" });
  assert.equal((await api.get(`/api/bookings/${ctx.booking}`).set(auth(other.body.token))).status, 404);
  assert.equal((await api.post("/api/reviews").set(auth(other.body.token)).send({ booking: ctx.booking, rating: 1 })).status, 404);
});

test("customer can cancel a pending booking; deleting a booked service deactivates it", async () => {
  const made = await api.post("/api/bookings").set(auth(ctx.customer)).send({
    service: ctx.service, scheduledDate: addDays(5), timeSlot: "11:00-13:00", address: "12 Test Street, Kochi", problemDescription: "Again",
  });
  assert.equal((await api.patch(`/api/bookings/${made.body.data._id}/status`).set(auth(ctx.customer)).send({ status: "cancelled" })).status, 200);
  const del = await api.delete(`/api/services/${ctx.service}`).set(auth(ctx.provider));
  assert.equal(del.body.deactivated, true);
  assert.equal((await api.get(`/api/services/${ctx.service}`)).status, 404);
});

test("document upload: type check, private download", async () => {
  const bad = await api.post("/api/providers/me/documents").set(auth(ctx.provider)).attach("documents", Buffer.from("x"), { filename: "a.exe", contentType: "application/x-msdownload" });
  assert.equal(bad.status, 400);
  const ok = await api.post("/api/providers/me/documents").set(auth(ctx.provider)).attach("documents", Buffer.from("%PDF-1.4 test"), { filename: "id.pdf", contentType: "application/pdf" });
  assert.equal(ok.status, 201);
  const file = ok.body.data.documents[0];
  assert.equal((await api.get(`/api/providers/documents/${file}`)).status, 401);
  assert.equal((await api.get(`/api/providers/documents/${file}`).set(auth(ctx.customer))).status, 403);
  assert.equal((await api.get(`/api/providers/documents/${file}`).set(auth(ctx.admin))).status, 200);
  assert.equal((await api.delete(`/api/providers/me/documents/${file}`).set(auth(ctx.provider))).status, 200);
});

test("admin stats and unknown routes", async () => {
  const stats = await api.get("/api/admin/stats").set(auth(ctx.admin));
  assert.equal(stats.status, 200);
  assert.ok(stats.body.data.bookings.completed >= 1);
  assert.equal((await api.get("/api/nope")).status, 404);
});
