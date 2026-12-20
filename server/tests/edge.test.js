// Edge-case, security, validation and concurrency tests.
// Runs against a SEPARATE database (<name>_itest) with uniquely named data.
import "dotenv/config";
process.env.MONGO_URI = process.env.MONGO_URI.replace(/\/([^/?]+)(\?|$)/, "/$1_itest$2");
process.env.NODE_ENV = "test";

import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import request from "supertest";
import app from "../app.js";
import User from "../models/User.js";
import Booking from "../models/Booking.js";
import { todayIST } from "../utils/dates.js";

const run = Date.now().toString(36);
const api = request(app);
const auth = (t) => ({ Authorization: `Bearer ${t}` });
const addDays = (n) => new Date(new Date(todayIST() + "T00:00:00Z").getTime() + n * 86400e3).toISOString().slice(0, 10);
let phoneSeq = 0;
const phone = () => `9${String(700000000 + Number(String(Date.now()).slice(-6)) * 10 + phoneSeq++).slice(-9)}`;
const S = {}; // shared state

const signup = async (label, role = "customer") => {
  const res = await api.post("/api/auth/register").send({
    name: label, email: `${label.toLowerCase()}.${run}@edge.com`, phone: phone(), password: "secret12", role,
  });
  assert.equal(res.status, 201, `register ${label}: ${JSON.stringify(res.body)}`);
  return { token: res.body.token, id: res.body.user.id };
};

before(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  await Promise.all(mongoose.modelNames().map((m) => mongoose.model(m).syncIndexes()));
  await User.create({ name: "Admin", email: `admin.${run}@edge.com`, phone: "9999999999", passwordHash: await bcrypt.hash("secret12", 10), role: "admin" });
  S.admin = (await api.post("/api/auth/login").send({ email: `admin.${run}@edge.com`, password: "secret12" })).body.token;

  // category + approved provider with one service, used by most tests
  S.category = (await api.post("/api/categories").set(auth(S.admin)).send({ name: `EdgeCat ${run}`, slug: `edgecat-${run}` })).body.data._id;
  S.prov = await signup("Provone", "provider");
  S.profile = (await api.put("/api/providers/me").set(auth(S.prov.token)).send({ businessName: `Edge Works ${run}`, district: "Kollam", locality: "Chinnakada" })).body.data._id;
  await api.patch(`/api/admin/providers/${S.profile}/verification`).set(auth(S.admin)).send({ status: "approved" });
  S.service = (await api.post("/api/services").set(auth(S.prov.token)).send({ category: S.category, title: `Edge svc ${run}`, price: 300 })).body.data._id;
  S.cust = await signup("Custone");
});
after(async () => mongoose.disconnect());

const bookingBody = (over = {}) => ({
  service: S.service, scheduledDate: addDays(20), timeSlot: "09:00-11:00",
  address: "14 Edge Road, Kollam 691001", problemDescription: "Edge case", ...over,
});

// ---------------------------------------------------------------- input safety
test("register rejects non-string / hostile input instead of crashing", async () => {
  const good = { name: "Hostile", email: `h.${run}@edge.com`, phone: phone(), password: "secret12" };
  for (const bad of [
    { name: 123 }, { name: ["a", "b"] }, { name: { $ne: 1 } }, { name: " " },
    { email: { $ne: null } }, { email: 5 }, { phone: 9876543210 }, { phone: { $gt: "" } },
    { password: 1234567 }, { password: { $ne: "" } }, { password: ["secret12"] },
  ]) {
    const res = await api.post("/api/auth/register").send({ ...good, ...bad });
    assert.equal(res.status, 400, `payload ${JSON.stringify(bad)} gave ${res.status}: ${res.body.message}`);
  }
  assert.equal((await api.post("/api/auth/register").send()).status, 400);
});

test("login is not vulnerable to operator injection and survives odd bodies", async () => {
  const u = await signup("Injectme");
  for (const body of [
    { email: { $ne: null }, password: { $ne: null } },
    { email: `injectme.${run}@edge.com`, password: { $ne: "" } },
    { email: [`injectme.${run}@edge.com`], password: "secret12x" },
    { email: 1, password: 2 }, {},
  ]) {
    const res = await api.post("/api/auth/login").send(body);
    assert.ok([400, 401].includes(res.status), `body ${JSON.stringify(body)} gave ${res.status}`);
  }
  assert.ok(u.token);
});

test("malformed JSON and wrong content type give 400, not 500", async () => {
  const bad = await api.post("/api/auth/login").set("Content-Type", "application/json").send("{ not json");
  assert.equal(bad.status, 400);
  assert.match(bad.body.message, /JSON/i);
  const text = await api.post("/api/auth/login").set("Content-Type", "text/plain").send("hello");
  assert.equal(text.status, 400);
});

test("invalid ObjectIds in URLs return 400, unknown ids 404", async () => {
  for (const url of ["/api/categories/abc", "/api/providers/abc", "/api/services/abc"]) {
    const res = await api.get(url);
    assert.equal(res.status, 400, url);
  }
  assert.equal((await api.get("/api/bookings/abc").set(auth(S.cust.token))).status, 400);
  const ghost = "64b000000000000000000000";
  assert.equal((await api.get(`/api/categories/${ghost}`)).status, 404);
  assert.equal((await api.get(`/api/providers/${ghost}`)).status, 404);
  assert.equal((await api.get(`/api/services/${ghost}`)).status, 404);
  assert.equal((await api.get(`/api/bookings/${ghost}`).set(auth(S.cust.token))).status, 404);
});

// ---------------------------------------------------------------- tokens
test("tampered, expired, wrong-secret and orphaned tokens are rejected", async () => {
  const [h, p, s] = S.cust.token.split(".");
  const evil = Buffer.from(JSON.stringify({ id: S.prov.id, iat: 1 })).toString("base64url");
  assert.equal((await api.get("/api/auth/me").set(auth(`${h}.${evil}.${s}`))).status, 401); // tampered payload
  const expired = jwt.sign({ id: S.cust.id }, process.env.JWT_SECRET, { expiresIn: -10 });
  const exp = await api.get("/api/auth/me").set(auth(expired));
  assert.equal(exp.status, 401);
  assert.match(exp.body.message, /expired/i);
  const wrong = jwt.sign({ id: S.cust.id }, "not-the-secret");
  assert.equal((await api.get("/api/auth/me").set(auth(wrong))).status, 401);
  const ghost = jwt.sign({ id: "64b000000000000000000000" }, process.env.JWT_SECRET);
  assert.equal((await api.get("/api/auth/me").set(auth(ghost))).status, 401); // user deleted
  const none = jwt.sign({ id: S.cust.id }, "", { algorithm: "none" });
  assert.equal((await api.get("/api/auth/me").set(auth(none))).status, 401);
  assert.equal((await api.get("/api/auth/me").set({ Authorization: `Token ${S.cust.token}` })).status, 401); // wrong scheme
  assert.equal((await api.get("/api/auth/me").set(auth(S.cust.token))).status, 200);
});

test("every protected endpoint returns 401 to guests", async () => {
  const guest = [
    ["get", "/api/auth/me"], ["get", "/api/providers/me"], ["put", "/api/providers/me"],
    ["post", "/api/providers/me/documents"], ["get", "/api/providers/documents/x.pdf"],
    ["get", "/api/services/mine"], ["post", "/api/services"], ["put", `/api/services/${S.service}`], ["delete", `/api/services/${S.service}`],
    ["post", "/api/bookings"], ["get", "/api/bookings/mine"], ["get", "/api/bookings/provider"], ["get", "/api/bookings/x"],
    ["patch", "/api/bookings/x/status"], ["post", "/api/reviews"], ["post", "/api/categories"],
    ["get", "/api/admin/stats"], ["get", "/api/admin/users"], ["get", "/api/admin/providers"], ["get", "/api/admin/bookings"],
    ["get", "/api/admin/services"], ["patch", "/api/admin/users/x/active"],
  ];
  for (const [m, url] of guest) {
    assert.equal((await api[m](url)).status, 401, `${m.toUpperCase()} ${url}`);
  }
});

test("role matrix: wrong roles get 403 on every role-gated endpoint", async () => {
  const cust = S.cust.token, prov = S.prov.token;
  const forbidden = [
    // customer may not use provider/admin endpoints
    [cust, "get", "/api/providers/me"], [cust, "put", "/api/providers/me"], [cust, "get", "/api/services/mine"],
    [cust, "post", "/api/services"], [cust, "get", "/api/bookings/provider"], [cust, "get", "/api/admin/stats"],
    [cust, "get", "/api/admin/users"], [cust, "patch", `/api/admin/providers/${S.profile}/verification`],
    [cust, "post", "/api/categories"], [cust, "put", `/api/categories/${S.category}`],
    // provider may not use customer/admin endpoints
    [prov, "post", "/api/bookings"], [prov, "get", "/api/bookings/mine"], [prov, "post", "/api/reviews"],
    [prov, "get", "/api/admin/stats"], [prov, "post", "/api/categories"],
    // admin may not book or review
    [S.admin, "post", "/api/bookings"], [S.admin, "post", "/api/reviews"], [S.admin, "get", "/api/providers/me"],
    [S.admin, "post", "/api/services"],
  ];
  for (const [t, m, url] of forbidden) {
    assert.equal((await api[m](url).set(auth(t)).send({})).status, 403, `${m.toUpperCase()} ${url}`);
  }
});

// ---------------------------------------------------------------- search & pagination robustness
test("search survives regex characters, odd numbers and extreme pagination", async () => {
  for (const q of [".*", "(", "[a-", "\\", "a|b", "+++", "$ne", "x".repeat(2000), "%00"]) {
    const res = await api.get("/api/services").query({ q });
    assert.equal(res.status, 200, `q=${q.slice(0, 10)} gave ${res.status}`);
    assert.equal((await api.get("/api/providers").query({ q })).status, 200);
  }
  assert.equal((await api.get("/api/services?minPrice=abc&maxPrice=xyz")).status, 200);
  assert.equal((await api.get("/api/services?minPrice=-5")).status, 200);
  assert.equal((await api.get("/api/services?category=not-a-category")).body.pagination.total, 0);
  assert.equal((await api.get("/api/services?provider=zzz")).status, 200);
  const big = await api.get("/api/services?limit=99999&page=-3");
  assert.equal(big.status, 200);
  assert.equal(big.body.pagination.limit, 50);
  assert.equal(big.body.pagination.page, 1);
  assert.equal((await api.get("/api/services?page=abc&limit=abc")).status, 200);
  const past = await api.get("/api/services?page=9999");
  assert.equal(past.status, 200);
  assert.deepEqual(past.body.data, []);
  // query-string operator injection must not be interpreted
  assert.equal((await api.get("/api/services?category[$ne]=x&district[$ne]=y")).status, 200);
  assert.equal((await api.get("/api/providers?district[$ne]=y&q[$regex]=.*")).status, 200);
});

test("search matches case-insensitively on district and finds the new provider", async () => {
  const hit = await api.get(`/api/services?district=KOLLAM&q=edge svc ${run}`);
  assert.equal(hit.body.pagination.total, 1);
  assert.equal(hit.body.data[0].provider.name, "Provone");
  assert.equal((await api.get(`/api/services?locality=chinna&q=${run}`)).body.pagination.total, 1);
  assert.equal((await api.get(`/api/providers?q=edge works ${run}&district=kollam`)).body.pagination.total, 1);
});

// ---------------------------------------------------------------- services
test("service validation and ownership", async () => {
  const mk = (b) => api.post("/api/services").set(auth(S.prov.token)).send({ category: S.category, title: "T", ...b });
  assert.equal((await mk({ price: -1 })).status, 400);
  assert.equal((await mk({ price: "abc" })).status, 400);
  assert.equal((await mk({})).status, 400);
  assert.equal((await mk({ price: "" })).status, 400);
  assert.equal((await mk({ price: 10, category: "nope" })).status, 400);
  assert.equal((await mk({ price: 10, category: "64b000000000000000000000" })).status, 400);
  assert.equal((await mk({ price: 10, title: "" })).status, 400);
  const rounded = await mk({ price: 12.7, title: `Rounded ${run}` });
  assert.equal(rounded.status, 201);
  assert.equal(rounded.body.data.price, 13);
  const free = await mk({ price: 0, title: `Free ${run}` });
  assert.equal(free.status, 201);

  // a second provider cannot touch it
  const other = await signup("Provtwo", "provider");
  await api.put("/api/providers/me").set(auth(other.token)).send({ businessName: `Two ${run}`, district: "Idukki" });
  assert.equal((await api.put(`/api/services/${rounded.body.data._id}`).set(auth(other.token)).send({ price: 1 })).status, 404);
  assert.equal((await api.delete(`/api/services/${rounded.body.data._id}`).set(auth(other.token))).status, 404);
  assert.equal((await api.get("/api/services/mine").set(auth(other.token))).body.count, 0);

  // deleting a never-booked service really deletes it
  const del = await api.delete(`/api/services/${rounded.body.data._id}`).set(auth(S.prov.token));
  assert.equal(del.body.deactivated, false);
  assert.equal((await api.delete(`/api/services/${rounded.body.data._id}`).set(auth(S.prov.token))).status, 404);
});

test("category switch: inactive categories vanish and cannot receive services", async () => {
  const slug = `tmpcat-${run}`;
  const cat = (await api.post("/api/categories").set(auth(S.admin)).send({ name: `Tmp ${run}`, slug })).body.data;
  const listed = async (t) => (await api.get("/api/categories").set(t ? auth(t) : {})).body.data.map((c) => c._id);
  assert.ok((await listed()).includes(cat._id));
  await api.put(`/api/categories/${cat._id}`).set(auth(S.admin)).send({ isActive: false });
  assert.ok(!(await listed()).includes(cat._id));
  assert.ok((await api.get("/api/categories?all=true").set(auth(S.admin))).body.data.some((c) => c._id === cat._id));
  assert.ok(!(await api.get("/api/categories?all=true")).body.data.some((c) => c._id === cat._id)); // guests can't use ?all
  const svc = await api.post("/api/services").set(auth(S.prov.token)).send({ category: cat._id, title: "x", price: 5 });
  assert.equal(svc.status, 400);
  assert.equal((await api.post("/api/categories").set(auth(S.admin)).send({ name: "no slug" })).status, 400);
  assert.equal((await api.post("/api/categories").set(auth(S.admin)).send({ name: `Tmp ${run}`, slug: "other" })).status, 409);
});

// ---------------------------------------------------------------- bookings
test("booking input validation", async () => {
  const post = (b) => api.post("/api/bookings").set(auth(S.cust.token)).send(bookingBody(b));
  assert.equal((await post({ scheduledDate: "15-03-2030" })).status, 400);
  assert.equal((await post({ scheduledDate: "2030-02-30" })).status, 400);
  assert.equal((await post({ scheduledDate: "2030-13-01" })).status, 400);
  assert.equal((await post({ scheduledDate: 20300315 })).status, 400);
  assert.equal((await post({ scheduledDate: "" })).status, 400);
  assert.equal((await post({ address: "short" })).status, 400);
  assert.equal((await post({ problemDescription: "" })).status, 400);
  assert.equal((await post({ timeSlot: "" })).status, 400);
  assert.equal((await post({ service: "abc" })).status, 404);
  assert.equal((await post({ service: { $ne: null } })).status, 404);
  assert.equal((await post({ scheduledDate: addDays(-1) })).status, 400);
  assert.equal((await post({ scheduledDate: "1999-01-01" })).status, 400);
  const today = await post({ scheduledDate: todayIST(), timeSlot: "16:00-18:00" });
  assert.equal(today.status, 201, "today (IST) must be bookable");
  assert.equal((await post({ price: 1, priceAtBooking: 1, status: "completed", customer: S.prov.id, scheduledDate: addDays(21) })).status, 201);
  const mine = await api.get("/api/bookings/mine").set(auth(S.cust.token));
  const last = mine.body.data[0];
  assert.equal(last.status, "pending", "client cannot set status");
  assert.equal(last.priceAtBooking, 300, "client cannot set price");
  assert.equal(String(last.customer._id), S.cust.id, "client cannot set customer");
});

test("concurrent bookings for one slot: exactly one wins", async () => {
  const racers = await Promise.all(Array.from({ length: 6 }, (_, i) => signup(`Racer${i}`)));
  const body = bookingBody({ scheduledDate: addDays(40), timeSlot: "14:00-16:00" });
  const results = await Promise.all(racers.map((r) => api.post("/api/bookings").set(auth(r.token)).send(body)));
  const codes = results.map((r) => r.status).sort();
  const created = codes.filter((c) => c === 201).length;
  const stored = await Booking.countDocuments({ provider: S.profile, scheduledDate: new Date(`${body.scheduledDate}T00:00:00Z`), timeSlot: body.timeSlot });
  assert.equal(stored, 1, `expected 1 stored booking, got ${stored} (status codes: ${codes})`);
  assert.equal(created, 1, `statuses: ${codes}`);
  assert.ok(codes.every((c) => c === 201 || c === 409), `unexpected statuses ${codes}`);
});

test("a cancelled or rejected booking frees the slot", async () => {
  const body = bookingBody({ scheduledDate: addDays(50), timeSlot: "11:00-13:00" });
  const a = await api.post("/api/bookings").set(auth(S.cust.token)).send(body);
  assert.equal(a.status, 201);
  assert.equal((await api.post("/api/bookings").set(auth(S.cust.token)).send(body)).status, 409);
  await api.patch(`/api/bookings/${a.body.data._id}/status`).set(auth(S.cust.token)).send({ status: "cancelled" });
  const b = await api.post("/api/bookings").set(auth(S.cust.token)).send(body);
  assert.equal(b.status, 201, "slot should be free after cancel");
  await api.patch(`/api/bookings/${b.body.data._id}/status`).set(auth(S.prov.token)).send({ status: "rejected" });
  assert.equal((await api.post("/api/bookings").set(auth(S.cust.token)).send(body)).status, 201, "slot should be free after reject");
});

test("status endpoint: ownership, bad values, final states", async () => {
  const outsider = await signup("Outsider");
  const otherProv = await signup("Provthree", "provider");
  await api.put("/api/providers/me").set(auth(otherProv.token)).send({ businessName: `Three ${run}`, district: "Idukki" });
  const b = (await api.post("/api/bookings").set(auth(S.cust.token)).send(bookingBody({ scheduledDate: addDays(60) }))).body.data._id;
  const set = (t, status) => api.patch(`/api/bookings/${b}/status`).set(auth(t)).send({ status });

  assert.equal((await set(outsider.token, "cancelled")).status, 404);   // not my booking
  assert.equal((await set(otherProv.token, "accepted")).status, 404);   // not my booking (other provider)
  assert.equal((await set(S.admin, "accepted")).status, 403);           // admin has no status rights
  assert.equal((await set(S.prov.token, "")).status, 400);
  assert.equal((await set(S.prov.token, "banana")).status, 400);
  assert.equal((await set(S.prov.token, "pending")).status, 400);
  assert.equal((await set(S.prov.token, { $ne: 1 })).status, 400);
  assert.equal((await set(S.prov.token, "accepted")).status, 200);
  assert.equal((await set(S.prov.token, "accepted")).status, 400);     // same status again
  assert.equal((await set(S.cust.token, "cancelled")).status, 400);    // too late to cancel
  assert.equal((await set(S.prov.token, "rejected")).status, 400);     // can't reject after accepting
  assert.equal((await set(S.prov.token, "in_progress")).status, 200);
  assert.equal((await set(S.prov.token, "completed")).status, 200);
  for (const s of ["pending", "accepted", "in_progress", "cancelled", "rejected", "completed"]) {
    assert.equal((await set(S.prov.token, s)).status, 400, `completed -> ${s}`);
    assert.equal((await set(S.cust.token, s)).status, 400, `completed -> ${s} (customer)`);
  }
  S.completed = b;
});

test("booking visibility: customers, providers and admin", async () => {
  const outsider = await signup("Nosy");
  const otherProv = await signup("Provfour", "provider");
  await api.put("/api/providers/me").set(auth(otherProv.token)).send({ businessName: `Four ${run}`, district: "Idukki" });
  assert.equal((await api.get(`/api/bookings/${S.completed}`).set(auth(outsider.token))).status, 404);
  assert.equal((await api.get(`/api/bookings/${S.completed}`).set(auth(otherProv.token))).status, 404);
  assert.equal((await api.get(`/api/bookings/${S.completed}`).set(auth(S.cust.token))).status, 200);
  assert.equal((await api.get(`/api/bookings/${S.completed}`).set(auth(S.prov.token))).status, 200);
  assert.equal((await api.get(`/api/bookings/${S.completed}`).set(auth(S.admin))).status, 200);
  const none = await api.get("/api/bookings/mine").set(auth(outsider.token));
  assert.equal(none.body.pagination.total, 0);
  const theirs = await api.get("/api/bookings/provider").set(auth(otherProv.token));
  assert.equal(theirs.body.pagination.total, 0, "another provider must see none of my bookings");
  const status = await api.get("/api/bookings/mine?status=completed").set(auth(S.cust.token));
  assert.ok(status.body.data.every((x) => x.status === "completed"));
  const noProfile = await signup("Provnoprofile", "provider");
  assert.equal((await api.get("/api/bookings/provider").set(auth(noProfile.token))).status, 200);
  assert.equal((await api.get("/api/services/mine").set(auth(noProfile.token))).body.count, 0);
});

// ---------------------------------------------------------------- reviews
test("review validation, rating math, and ownership", async () => {
  const post = (t, b) => api.post("/api/reviews").set(auth(t)).send(b);
  for (const rating of [0, 6, -1, 3.5, "abc", null, "", {}]) {
    assert.equal((await post(S.cust.token, { booking: S.completed, rating })).status, 400, `rating ${JSON.stringify(rating)}`);
  }
  assert.equal((await post(S.cust.token, { rating: 5 })).status, 400);
  assert.equal((await post(S.cust.token, { booking: "abc", rating: 5 })).status, 404);
  assert.equal((await post(S.prov.token, { booking: S.completed, rating: 5 })).status, 403);
  const stranger = await signup("Stranger");
  assert.equal((await post(stranger.token, { booking: S.completed, rating: 1 })).status, 404);

  assert.equal((await post(S.cust.token, { booking: S.completed, rating: "5", comment: "Great" })).status, 201);
  assert.equal((await post(S.cust.token, { booking: S.completed, rating: 1 })).status, 409);

  // second completed booking with another rating -> average 3.5 -> 3.5
  const b2 = (await api.post("/api/bookings").set(auth(S.cust.token)).send(bookingBody({ scheduledDate: addDays(61) }))).body.data._id;
  for (const s of ["accepted", "in_progress", "completed"]) await api.patch(`/api/bookings/${b2}/status`).set(auth(S.prov.token)).send({ status: s });
  assert.equal((await post(S.cust.token, { booking: b2, rating: 2 })).status, 201);
  const prof = (await api.get(`/api/providers/${S.profile}`)).body.data;
  assert.equal(prof.profile.ratingCount, 2);
  assert.equal(prof.profile.ratingAverage, 3.5);
  assert.equal(prof.reviews.length, 2);
  const paged = await api.get(`/api/reviews/provider/${S.profile}?limit=1`);
  assert.equal(paged.body.data.length, 1);
  assert.equal(paged.body.pagination.pages, 2);

  // rejected / cancelled / pending bookings cannot be reviewed
  const b3 = (await api.post("/api/bookings").set(auth(S.cust.token)).send(bookingBody({ scheduledDate: addDays(62) }))).body.data._id;
  assert.equal((await post(S.cust.token, { booking: b3, rating: 5 })).status, 400);
  await api.patch(`/api/bookings/${b3}/status`).set(auth(S.cust.token)).send({ status: "cancelled" });
  assert.equal((await post(S.cust.token, { booking: b3, rating: 5 })).status, 400);
});

// ---------------------------------------------------------------- provider profile & verification
test("profile validation, rejection and re-submission", async () => {
  const p = await signup("Provfive", "provider");
  const put = (b) => api.put("/api/providers/me").set(auth(p.token)).send(b);
  assert.equal((await put({})).status, 400);                                           // businessName/district required
  assert.equal((await put({ businessName: "X" })).status, 400);                        // district required
  assert.equal((await put({ businessName: "X", district: "Y", experienceYears: -2 })).status, 400);
  assert.equal((await put({ businessName: "X", district: "Y", experienceYears: "abc" })).status, 400);
  const ok = await put({ businessName: `Five ${run}`, district: "Wayanad", experienceYears: "3" });
  assert.equal(ok.status, 201);
  assert.equal(ok.body.data.experienceYears, 3);
  assert.equal(ok.body.data.verificationStatus, "pending");
  assert.equal((await put({ bio: "updated" })).status, 200);                           // partial update, second call = 200
  const mine = (await api.get("/api/providers/me").set(auth(p.token))).body.data;
  assert.equal(mine.bio, "updated");
  assert.equal(mine.businessName, `Five ${run}`);

  // a client cannot self-approve through the profile endpoint
  const sneaky = await put({ verificationStatus: "approved", ratingAverage: 5, user: S.prov.id });
  assert.equal(sneaky.body.data.verificationStatus, "pending");
  assert.equal(sneaky.body.data.ratingAverage, 0);
  assert.equal(String(sneaky.body.data.user), p.id);

  // pending providers are not public
  assert.equal((await api.get(`/api/providers/${mine._id}`)).status, 404);
  // rejection and re-submission
  assert.equal((await api.patch(`/api/admin/providers/${mine._id}/verification`).set(auth(S.admin)).send({ status: "rejected", reason: "   " })).status, 400);
  assert.equal((await api.patch(`/api/admin/providers/${mine._id}/verification`).set(auth(S.admin)).send({ status: "maybe" })).status, 400);
  const rej = await api.patch(`/api/admin/providers/${mine._id}/verification`).set(auth(S.admin)).send({ status: "rejected", reason: "Blurry ID" });
  assert.equal(rej.body.data.rejectionReason, "Blurry ID");
  assert.equal((await api.get(`/api/providers/${mine._id}`)).status, 404);
  const again = await put({ bio: "fixed my profile" });
  assert.equal(again.body.data.verificationStatus, "pending");
  assert.equal(again.body.data.rejectionReason, undefined);
  assert.equal((await api.patch(`/api/admin/providers/64b000000000000000000000/verification`).set(auth(S.admin)).send({ status: "approved" })).status, 404);
});

test("approved provider can be un-approved: disappears from search and booking", async () => {
  const p = await signup("Provsix", "provider");
  const prof = (await api.put("/api/providers/me").set(auth(p.token)).send({ businessName: `Six ${run}`, district: "Kollam" })).body.data._id;
  await api.patch(`/api/admin/providers/${prof}/verification`).set(auth(S.admin)).send({ status: "approved" });
  const svc = (await api.post("/api/services").set(auth(p.token)).send({ category: S.category, title: `Six svc ${run}`, price: 100 })).body.data._id;
  assert.equal((await api.get(`/api/services?q=Six svc ${run}`)).body.pagination.total, 1);
  await api.patch(`/api/admin/providers/${prof}/verification`).set(auth(S.admin)).send({ status: "rejected", reason: "Licence expired" });
  assert.equal((await api.get(`/api/services?q=Six svc ${run}`)).body.pagination.total, 0);
  assert.equal((await api.get(`/api/services/${svc}`)).status, 404);
  const book = await api.post("/api/bookings").set(auth(S.cust.token)).send(bookingBody({ service: svc, scheduledDate: addDays(70) }));
  assert.equal(book.status, 400);
});

// ---------------------------------------------------------------- admin controls
test("admin can disable a user: login and live tokens stop working", async () => {
  const u = await signup("Disableme");
  assert.equal((await api.get("/api/auth/me").set(auth(u.token))).status, 200);
  assert.equal((await api.patch(`/api/admin/users/${u.id}/active`).set(auth(S.admin)).send({ isActive: false })).status, 200);
  assert.equal((await api.get("/api/auth/me").set(auth(u.token))).status, 401);
  assert.equal((await api.post("/api/auth/login").send({ email: `disableme.${run}@edge.com`, password: "secret12" })).status, 401);
  await api.patch(`/api/admin/users/${u.id}/active`).set(auth(S.admin)).send({ isActive: true });
  assert.equal((await api.get("/api/auth/me").set(auth(u.token))).status, 200);
  const adminUser = (await api.get(`/api/admin/users?role=admin`).set(auth(S.admin))).body.data[0];
  assert.equal((await api.patch(`/api/admin/users/${adminUser._id}/active`).set(auth(S.admin)).send({ isActive: false })).status, 400);
  assert.equal((await api.patch(`/api/admin/users/64b000000000000000000000/active`).set(auth(S.admin)).send({ isActive: false })).status, 404);
  assert.equal((await api.patch(`/api/admin/users/abc/active`).set(auth(S.admin)).send({ isActive: false })).status, 400);
});

test("admin lists: filters, search and pagination metadata", async () => {
  const users = await api.get(`/api/admin/users?q=Provone.${run}&role=provider`).set(auth(S.admin));
  assert.equal(users.body.pagination.total, 1);
  assert.ok(!("passwordHash" in users.body.data[0]), "admin user list must not leak hashes");
  const page = await api.get("/api/admin/users?limit=2&page=2").set(auth(S.admin));
  assert.equal(page.body.data.length, 2);
  assert.equal(page.body.pagination.page, 2);
  assert.ok((await api.get("/api/admin/providers?status=approved").set(auth(S.admin))).body.data.every((p) => p.verificationStatus === "approved"));
  assert.ok((await api.get("/api/admin/bookings?status=completed").set(auth(S.admin))).body.data.every((b) => b.status === "completed"));
  assert.equal((await api.get("/api/admin/services").set(auth(S.admin))).status, 200);
  const hide = await api.patch(`/api/admin/services/${S.service}/active`).set(auth(S.admin)).send({ isActive: false });
  assert.equal(hide.body.data.isActive, false);
  assert.equal((await api.get(`/api/services/${S.service}`)).status, 404);
  await api.patch(`/api/admin/services/${S.service}/active`).set(auth(S.admin)).send({ isActive: true });
  assert.equal((await api.get(`/api/services/${S.service}`)).status, 200);
});

test("admin stats numbers are consistent", async () => {
  const { data } = (await api.get("/api/admin/stats").set(auth(S.admin))).body;
  const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
  assert.equal(sum(data.bookings), await Booking.countDocuments());
  assert.equal(sum(data.users), await User.countDocuments());
  assert.ok(data.completedRevenue >= 600);
  assert.ok(Array.isArray(data.bookingsLast7Days));
  assert.ok(data.topProviders.length >= 1);
});

// ---------------------------------------------------------------- uploads
test("uploads: limits, types, ownership and path traversal", async () => {
  const p = await signup("Uploader", "provider");
  assert.equal((await api.post("/api/providers/me/documents").set(auth(p.token)).attach("documents", Buffer.from("%PDF"), { filename: "a.pdf", contentType: "application/pdf" })).status, 404); // no profile yet
  await api.put("/api/providers/me").set(auth(p.token)).send({ businessName: `Up ${run}`, district: "Kollam" });
  const up = (files) => { const r = api.post("/api/providers/me/documents").set(auth(p.token)); files.forEach(([n, t, b]) => r.attach("documents", b ?? Buffer.from("%PDF-1.4 ok"), { filename: n, contentType: t })); return r; };
  assert.equal((await api.post("/api/providers/me/documents").set(auth(p.token))).status, 400);                    // no file
  assert.equal((await up([["x.exe", "application/x-msdownload"]])).status, 400);
  assert.equal((await up([["x.html", "text/html"]])).status, 400);
  assert.equal((await up([["big.pdf", "application/pdf", Buffer.alloc(5 * 1024 * 1024 + 10, 1)]])).status, 400);   // > 5 MB
  assert.equal((await up(Array.from({ length: 6 }, (_, i) => [`${i}.pdf`, "application/pdf"]))).status, 400);       // > 5 files at once
  const first = await up([["a.pdf", "application/pdf"], ["b.png", "image/png"]]);
  assert.equal(first.status, 201);
  const names = first.body.data.documents;
  assert.equal(names.length, 2);
  assert.ok(names.every((n) => /^\d+-[a-f0-9]{16}\.(pdf|png|jpg)$/.test(n)), `file names must be server generated, got ${names}`);
  const more = await up(Array.from({ length: 4 }, (_, i) => [`m${i}.pdf`, "application/pdf"]));
  assert.equal(more.status, 400, "total of 5 documents enforced");
  assert.equal((await api.get("/api/providers/me").set(auth(p.token))).body.data.documents.length, 2, "rejected upload must not add documents");

  const other = await signup("Uploadtwo", "provider");
  await api.put("/api/providers/me").set(auth(other.token)).send({ businessName: `Up2 ${run}`, district: "Kollam" });
  assert.equal((await api.get(`/api/providers/documents/${names[0]}`).set(auth(other.token))).status, 403);
  assert.equal((await api.get(`/api/providers/documents/${names[0]}`).set(auth(S.cust.token))).status, 403);
  assert.equal((await api.get(`/api/providers/documents/${names[0]}`).set(auth(p.token))).status, 200);
  for (const evil of ["..%2F..%2Fpackage.json", "..%5C..%5C.env", "%2e%2e%2f%2e%2e%2fserver.js", "nope.pdf"]) {
    const r = await api.get(`/api/providers/documents/${evil}`).set(auth(p.token));
    assert.ok([403, 404].includes(r.status), `${evil} -> ${r.status}`);
    assert.ok(!String(r.text).includes("JWT_SECRET"));
  }
  assert.equal((await api.delete(`/api/providers/me/documents/${names[0]}`).set(auth(other.token))).status, 404); // not mine
  assert.equal((await api.delete(`/api/providers/me/documents/${names[0]}`).set(auth(p.token))).status, 200);
  assert.equal((await api.get(`/api/providers/documents/${names[0]}`).set(auth(p.token))).status, 404);
  await api.delete(`/api/providers/me/documents/${names[1]}`).set(auth(p.token));
});

// ---------------------------------------------------------------- http hygiene
test("CORS, unknown routes and response hygiene", async () => {
  const allowed = await api.get("/").set("Origin", "http://localhost:5173");
  assert.equal(allowed.headers["access-control-allow-origin"], "http://localhost:5173");
  const denied = await api.get("/").set("Origin", "https://evil.example");
  assert.equal(denied.headers["access-control-allow-origin"], undefined);
  const nf = await api.get("/api/unknown/path");
  assert.equal(nf.status, 404);
  assert.equal(nf.body.success, false);
  assert.equal((await api.delete("/api/auth/login")).status, 404);
  const meta = await api.get("/api/meta");
  assert.equal(meta.body.timeSlots.length, 4);
  assert.ok(meta.body.districts.includes("Ernakulam") && meta.body.districts.length === 14);
  // errors never leak stack traces in production
  process.env.NODE_ENV = "production";
  const prod = await api.get("/api/nothing-here");
  process.env.NODE_ENV = "test";
  assert.equal(prod.body.stack, undefined);
  // nothing sensitive in any public payload
  const pub = JSON.stringify([(await api.get("/api/providers")).body, (await api.get("/api/services")).body, (await api.get(`/api/providers/${S.profile}`)).body]);
  assert.ok(!/passwordHash|documents|rejectionReason|"email"|"phone"/.test(pub), "public payloads must not leak private fields");
});
