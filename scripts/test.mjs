import { database } from "./dev.mjs";
import worker from "../dist/server/index.js";
import assert from "node:assert/strict";
const env = { DB: database() };
async function call(action, key = "", fields = {}, status = 200) {
  const r = await worker.fetch(
    new Request("https://localhost/api", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Duo-Key": key },
      body: JSON.stringify({ action, ...fields }),
    }),
    env,
  );
  assert.equal(r.status, status, action);
  return r.json();
}
let a = await call("start", "", { name: "A" }),
  c = await call("start", "", { name: "C" });
await call("sync", "", {}, 401);
await call("join", "", { name: "B", code: "xxxx" }, 400);
const { code } = await call("invite", a.key);
await call("join", "", { name: "B", code: a.code }, 400);
let b = await call("join", "", { name: "B", code });
await call("join", "", { name: "Z", code }, 400);
assert.deepEqual((await call("sync", a.key)).names, ["A", "B"]);
for (let i = 0; i < 4; i++) {
  let [x, y] = i % 2 ? [b, a] : [a, b];
  let { tasks } = await call("send", x.key, { type: "Café", msg: "¿Café?" });
  const id = tasks[0].id;
  assert.equal((await call("sync", y.key)).tasks[0].id, id);
  await call("accept", c.key, { id, dest: 1 }, 409);
  await call("accept", x.key, { id, dest: 1 }, 403);
  await call("accept", y.key, { id, dest: 1 });
  await call("deliver", y.key, { id });
  await call("confirm", y.key, { id }, 403);
  await call("confirm", x.key, { id });
  await call("confirm", x.key, { id }, 409);
}
for (let u of [a, b]) assert.equal((await call("sync", u.key)).count, 4);
assert.equal((await call("sync", c.key)).tasks.length, 0);
await env.DB.prepare("UPDATE duos SET expires=0").bind().run();
await call("join", "", { name: "D", code: c.code }, 400);
console.log(
  "OK · two profiles, isolated third account, expired and single use codes, role checks, no duplicate XP, 4 missions",
);
for (let dest of [10, 68, -1]) {
  const id = (await call("send", a.key, { type: "Café", msg: "Café para dos" }))
    .tasks[0].id;
  await call("accept", b.key, { id, dest: -1, point: [90, 90] }, 403);
  await call("accept", b.key, { id, dest: 3 }, 403);
  await call("accept", b.key, { id, dest, point: [31.75, -106.42] });
  const saved = (await call("sync", a.key)).tasks[0];
  assert.equal(saved.dest, dest);
  assert.deepEqual(saved.point, dest === -1 ? [31.75, -106.42] : undefined);
}
console.log("OK · destinations in both cities and manual pins");
const me = "a".repeat(64),
  other = "b".repeat(64);
let one = await call("solo.add", me, {
  title: "Estudiar",
  due: "2027-01-01",
  important: true,
  rev: 0,
});
const id = one.items[0].id;
assert.equal((await call("solo.list", other)).items.length, 0);
await call("solo.list", a.key, {}, 401);
await call("solo.done", other, { rev: 0, id, done: true }, 404);
await call(
  "solo.edit",
  me,
  { rev: 1, id, title: "Otra", due: "2026-02-30" },
  400,
);
await call("solo.edit", me, { rev: 1, id, title: "Práctica" });
await call("solo.done", me, { rev: 1, id, done: true }, 409);
let done = await call("solo.done", me, { rev: 2, id, done: true });
assert.ok(done.items[0].done);
assert.equal(
  (await call("solo.done", me, { rev: 3, id, done: false })).items[0].done,
  0,
);
assert.equal((await call("solo.remove", me, { id, rev: 4 })).items.length, 0);
console.log(
  "OK · solo privacy, date validation, editing, conflicts, completion, undo, deletion",
);
import { readFileSync } from "node:fs";
const { stats, guess } = new Function(
  readFileSync("web/stats.js", "utf8") + ";return {stats,guess}",
)();
const demo = [
  "2026-12-28",
  "2026-12-29",
  "2026-12-29",
  "2026-12-31",
  "2027-01-01",
  "2027-01-02",
].map((completedDay) => ({ title: "Estudiar", completedDay, done: 1 }));
let progress = stats(demo, "2027-01-03");
assert.deepEqual(
  [progress.level, progress.streak, progress.best, progress.unlocked],
  [2, 3, 3, 4],
);
assert.equal(stats(demo, "2027-01-04").streak, 0);
assert.equal(stats(demo.slice(1, 3), "2026-12-29").unlocked, 1);
assert.deepEqual(
  ["Correr", "Examen", "Ordenar", "Ahorrar", "Llamar", "Pareja"].map(guess),
  [0, 1, 2, 3, 4, 5],
);
let nt = await call("solo.add", other, { title: "Correr", rev: 0, trait: 0 });
let taskId = nt.items[0].id;
await call(
  "solo.edit",
  other,
  { id: taskId, rev: 1, title: "Correr", trait: 7 },
  400,
);
let result = await call("solo.done", other, {
  id: taskId,
  rev: 1,
  done: true,
  zone: "America/Ciudad_Juarez",
});
assert.match(result.items[0].completedDay, /^\d{4}-\d\d-\d\d$/);
assert.equal(result.items[0].trait, 0);
console.log(
  "OK · streaks, duplicate dates, skill branches, levels, traits, local dates",
);
const shopUser = "c".repeat(64);
let v = await call("solo.add", shopUser, {
  title: "Preparar una cena",
  rev: 0,
});
const tid = v.items[0].id;
async function shop(op, args = {}, status = 200) {
  const response = await call(
    "solo." + op,
    shopUser,
    { rev: v.rev, ...args },
    status,
  );
  if (status === 200) v = response;
}
await shop("equip", { sku: 1, price: 0 }, 400);
await shop("done", { id: tid, done: true });
assert.equal(v.wallet.coins, 10);
await shop("done", { id: tid, done: false });
await shop("done", { id: tid, done: true });
assert.equal(v.wallet.coins, 10);
await shop("equip", { sku: 1 });
assert.deepEqual([v.wallet.coins, v.wallet.look], [0, 1]);
await shop("equip", { sku: 0 });
await shop("equip", { sku: 1 });
await shop("reward", { title: "Café", price: -1 }, 400);
await shop("reward", { title: "Café", price: 10 });
const rid = v.wallet.rewards[0].id;
await shop("redeem", { id: rid, price: 0 }, 400);
for (let i = 0; i < 6; i++) {
  await shop("add", { title: "Leer " + i });
  await shop("done", { id: v.items[0].id, done: true });
}
await shop("redeem", { id: rid });
await shop("retire", { id: rid });
await shop("equip", { sku: 5 });
await shop("list");
assert.deepEqual(
  [
    v.wallet.home,
    v.wallet.coins,
    v.wallet.history.length,
    v.wallet.rewards.length,
  ],
  [5, 0, 1, 0],
);
assert.equal((await call("solo.list", other)).wallet.home, 4);
console.log(
  "OK · no duplicate coins, price checks, wardrobe, apartment, redemption, isolation",
);
const legacy = "e".repeat(64);
const hash = Buffer.from(
  await crypto.subtle.digest("SHA-256", new TextEncoder().encode(legacy)),
).toString("hex");
env.DB.prepare(
  "INSERT INTO solo_lists(owner_hash,revision,items) VALUES(?,1,?)",
)
  .bind(
    hash,
    JSON.stringify([{ title: "Previously completed", done: 1, id: "old" }]),
  )
  .run();
const before = await call("solo.list", legacy);
assert.equal(before.wallet.coins, 10);
const purchase = await call("solo.equip", legacy, { rev: 1, sku: 1 });
assert.equal(purchase.wallet.coins, 0);
await call("solo.equip", legacy, { rev: 1, sku: 1 }, 409);
assert.equal((await call("solo.list", legacy)).wallet.coins, 0);
console.log("OK · existing users receive past credits once");

// Two clients try to redeem the same 10-coin balance at the same revision.
const raceKey = "f".repeat(64);
const created = await call("solo.add", raceKey, { title: "Walk", rev: 0 });
const earned = await call("solo.done", raceKey, {
  id: created.items[0].id, done: true, rev: created.rev,
});
const offer = await call("solo.reward", raceKey, {
  title: "Coffee", price: 10, rev: earned.rev,
});
const redeemOnce = () => worker.fetch(
  new Request("https://localhost/api", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Duo-Key": raceKey },
    body: JSON.stringify({
      action: "solo.redeem", id: offer.wallet.rewards[0].id, rev: offer.rev,
    }),
  }),
  env,
);
const results = await Promise.all([redeemOnce(), redeemOnce()]);
assert.deepEqual(results.map(r => r.status).sort(), [200, 409]);
const finalList = await call("solo.list", raceKey);
assert.equal(finalList.wallet.coins, 0);
assert.equal(finalList.wallet.history.length, 1);
assert.equal(finalList.rev, offer.rev + 1);
console.log("OK · concurrent redemptions debit the same balance only once");

assert.deepEqual(
  ["Go for a walk", "Study programming", "Do laundry", "Check my budget", "Call a friend", "Date night"].map(guess),
  [0, 1, 2, 3, 4, 5],
);
for (const [path, label] of [["/", "Create my duo"], ["/individual", "Add task"]]) {
  const page = await (await worker.fetch(new Request("https://localhost" + path), env)).text();
  assert.match(page, /<html lang="?en/);
  assert.ok(page.includes(label));
}
const legacyQuest = await call("send", a.key, { type: "Helado", msg: "Ice cream tonight?" });
assert.equal(legacyQuest.tasks[0].type, "Helado");
assert.equal(legacyQuest.tasks[0].msg, "Ice cream tonight?");
console.log("OK · English UI, bilingual suggestions and existing quest IDs");
