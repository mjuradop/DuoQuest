const headers = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
};
const reply = (obj, status = 200) => Response.json(obj, { headers, status });
const error = (message, status = 400) => reply({ error: message }, status);
const hex = (buf) =>
  Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join(
    "",
  );
const random = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
const digest = async (str) =>
  hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str)));
const clean = (s, max) => (typeof s === "string" ? s.trim().slice(0, max) : "");
const types = ["Café", "Cine", "Flores", "Helado", "Personalizada"];
function openWallet(row, items) {
  if (row?.wallet) return JSON.parse(row.wallet);
  let coins = 0;
  for (const item of items)
    if (item.done) {
      item.paid = true;
      coins += 10;
    }
  return { coins, owned: [0, 4], look: 0, home: 4, rewards: [], history: [] };
}
function purchase(b, w) {
  const charge = (cost) => {
    if (w.coins < cost) return false;
    w.coins -= cost;
    return true;
  };
  if (b.action === "solo.equip") {
    const sku = b.sku;
    if (!Number.isInteger(sku) || !catalog[sku]) return "Artículo inválido.";
    const [slot, , price] = catalog[sku];
    if (!w.owned.includes(sku)) {
      if (!charge(price)) return "Te faltan monedas.";
      w.owned.push(sku);
    }
    w[slot] = sku;
  } else if (b.action === "solo.reward") {
    const title = clean(b.title, 75);
    if (!title || !Number.isInteger(b.price) || b.price < 1 || b.price > 15000)
      return "Revisa el nombre y el costo.";
    if (w.rewards.length >= 40)
      return "Puedes tener hasta 40 recompensas activas.";
    w.rewards.push({ id: random(12), title, price: b.price });
  } else {
    const i = w.rewards.findIndex((r) => r.id === b.id);
    if (i < 0) return "Recompensa no encontrada.";
    if (b.action === "solo.retire") w.rewards.splice(i, 1);
    else if (b.action === "solo.redeem") {
      const reward = w.rewards[i];
      if (!charge(reward.price)) return "Te faltan monedas.";
      w.history.unshift({ ...reward, date: Date.now() });
      w.history = w.history.slice(0, 50);
    } else return "Acción inválida.";
  }
}
async function personal(b, key, sql) {
  if (!/^[0-9a-f]{64}$/.test(key))
    return error("Clave individual inválida.", 401);
  const hash = await digest(key);
  const row = await sql(
    "SELECT revision,items,wallet FROM solo_lists WHERE owner_hash=?",
    hash,
  ).first();
  const rev = row?.revision || 0,
    items = row ? JSON.parse(row.items) : [];
  const wallet = openWallet(row, items);
  const op = b.action;
  if (op === "solo.list") return reply({ rev, items, wallet });
  if (b.rev !== rev)
    return error(
      "La lista cambió en otro dispositivo. Recarga antes de continuar.",
      409,
    );
  let task = items.find((t) => t.id === b.id);
  if (
    ["solo.equip", "solo.reward", "solo.retire", "solo.redeem"].includes(op)
  ) {
    const issue = purchase(b, wallet);
    if (issue) return error(issue);
  } else if (op === "solo.add" || op === "solo.edit") {
    const title = clean(b.title, 150),
      place = clean(b.place, 100),
      due = b.due || "";
    if (
      !title ||
      typeof due !== "string" ||
      (due &&
        (!/^\d{4}-\d\d-\d\d$/.test(due) ||
          !Number.isFinite(Date.parse(due)) ||
          new Date(due).toISOString().slice(0, 10) !== due))
    )
      return error("Revisa la tarea y su fecha.");
    if (op === "solo.add") {
      if (items.length >= 1500)
        return error(
          "Lista llena. Elimina alguna tarea antigua para añadir otra.",
        );
      task = { id: random(12), created: Date.now(), done: 0 };
      items.unshift(task);
    }
    if (!task) return error("Tarea no encontrada.", 404);
    if (b.trait !== undefined) {
      if (!Number.isInteger(b.trait) || b.trait < 0 || b.trait >= 6)
        return error("Atributo inválido.");
      task.trait = b.trait;
    }
    Object.assign(task, { title, due, place, important: b.important === true });
  } else if (!task) return error("Tarea no encontrada.", 404);
  else if (op === "solo.done") {
    if (b.done === true && !task.done) {
      task.done = Date.now();
      if (!task.paid) {
        task.paid = true;
        wallet.coins += 10;
      }
      if (b.zone)
        try {
          const parts = new Intl.DateTimeFormat("en-US", {
            timeZone: clean(b.zone, 80),
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
          }).formatToParts(task.done);
          task.completedDay = ["year", "month", "day"]
            .map((k) => parts.find((p) => p.type === k).value)
            .join("-");
        } catch {}
    } else if (b.done !== true) {
      task.done = 0;
      delete task.completedDay;
    }
  } else if (op === "solo.remove") items.splice(items.indexOf(task), 1);
  else return error("Acción inválida.");
  const data = JSON.stringify(items);
  const result = rev
    ? await sql(
        "UPDATE solo_lists SET revision=revision+1,items=?,wallet=? WHERE owner_hash=? AND revision=?",
        data,
        JSON.stringify(wallet),
        hash,
        rev,
      ).run()
    : await sql(
        "INSERT OR IGNORE INTO solo_lists(owner_hash,revision,items,wallet) VALUES(?,1,?,?)",
        hash,
        data,
        JSON.stringify(wallet),
      ).run();
  if (!result.meta.changes)
    return error("La lista cambió. Actualiza para ver la última versión.", 409);
  return reply({ rev: rev + 1, items, wallet });
}
async function api(request, db) {
  if (
    request.method !== "POST" ||
    request.headers.get("content-type") !== "application/json" ||
    request.headers.get("sec-fetch-site") === "cross-site"
  )
    return error("Solicitud inválida.", 403);
  if (Number(request.headers.get("content-length")) > 4096)
    return error("Petición demasiado larga.");
  const b = await request.json().catch(() => null);
  if (!b || typeof b.action !== "string") return error("Petición inválida.");
  const sql = (query, ...args) => db.prepare(query).bind(...args);
  const name = clean(b.name, 24),
    act = b.action;
  let key = request.headers.get("X-Duo-Key") || "";
  if (act.startsWith("solo.")) return personal(b, key, sql);
  if (["start", "join"].includes(act)) {
    if (!name) return error("Escribe tu nombre.");
    key = random(24);
    if (act === "start") {
      let code = random(8);
      await sql(
        "INSERT INTO duos(id,first_key,invitation,expires,data) VALUES(?,?,?,?,?)",
        random(16),
        await digest(key),
        await digest(code),
        Date.now() + 900000,
        JSON.stringify({ names: [name], tasks: [], count: 0 }),
      ).run();
      return reply({ key, code });
    }
    let code = clean(b.code, 32).replace(/[- ]/g, "").toLowerCase();
    let row = await sql(
      "SELECT * FROM duos WHERE invitation=? AND expires>? AND second_key IS NULL",
      await digest(code),
      Date.now(),
    ).first();
    if (!row) return error("Código inválido, vencido o ya usado.");
    let data = JSON.parse(row.data);
    data.names.push(name);
    let r = await sql(
      "UPDATE duos SET second_key=?, invitation=NULL,expires=NULL,data=?,revision=revision+1 WHERE id=? AND revision=? AND second_key IS NULL AND expires>?",
      await digest(key),
      JSON.stringify(data),
      row.id,
      row.revision,
      Date.now(),
    ).run();
    return r.meta.changes
      ? reply({ key })
      : error("El código cambió. Intenta de nuevo.", 409);
  }
  if (!/^[a-f0-9]{48}$/.test(key))
    return error("Revisa tu clave de acceso.", 401);
  let hash = await digest(key);
  let row = await sql(
    "SELECT * FROM duos WHERE first_key=? OR second_key=?",
    hash,
    hash,
  ).first();
  if (!row) return error("Clave personal incorrecta.", 401);
  let me = Number(row.second_key === hash),
    data = JSON.parse(row.data),
    rev = row.revision;
  if (act === "sync") return reply({ me, ...data, rev });
  if (act === "invite" && !me && !row.second_key) {
    let code = random(8);
    let r = await sql(
      "UPDATE duos SET invitation=?,expires=?,revision=revision+1 WHERE id=? AND second_key IS NULL",
      await digest(code),
      Date.now() + 900000,
      row.id,
    ).run();
    return r.meta.changes
      ? reply({ code })
      : error("La cuenta ya está vinculada.");
  }
  let t = data.tasks.find((t) => t.id === b.id);
  if (act === "send") {
    let msg = clean(b.msg, 150),
      place = clean(b.place, 64);
    if (
      !msg ||
      !types.includes(b.type) ||
      (b.type === "Personalizada" && !place)
    )
      return error("Revisa el mensaje y el destino.");
    if (data.tasks.filter((t) => t.stage < 3).length >= 40)
      return error("Tienen 40 misiones pendientes. Terminen o retiren alguna.");
    data.tasks.unshift({
      id: random(12),
      msg,
      place,
      type: b.type,
      from: me,
      stage: 0,
      dest: 0,
      created: Date.now(),
    });
  } else if (!t || t.stage >= 3) return error("La misión ya terminó.", 409);
  else if (act === "cancel" && t.from === me && t.stage === 0)
    data.tasks = data.tasks.filter((v) => v !== t);
  else if (
    act === "accept" &&
    t.from !== me &&
    t.stage === 0 &&
    b.dest === -1 &&
    Array.isArray(b.point) &&
    b.point.length === 2 &&
    b.point.every(Number.isFinite) &&
    b.point[0] >= 31.55 &&
    b.point[0] <= 32.03 &&
    b.point[1] >= -106.68 &&
    b.point[1] <= -106.1
  ) {
    t.stage = 1;
    t.dest = -1;
    t.point = b.point.map((x) => +x.toFixed(5));
  } else if (
    act === "accept" &&
    t.from !== me &&
    t.stage === 0 &&
    Number.isInteger(b.dest) &&
    ([0, 1, 2].includes(b.dest) || poi[b.dest]?.[1] === t.type)
  ) {
    t.stage = 1;
    t.dest = b.dest;
  } else if (act === "deliver" && t.from !== me && t.stage === 1) t.stage = 2;
  else if (act === "confirm" && t.from === me && t.stage === 2) {
    t.stage = 3;
    t.date = Date.now();
    data.count++;
    let k = 0;
    data.tasks = data.tasks.filter((t) => t.stage < 3 || ++k <= 100);
  } else return error("Acción no disponible para este perfil.", 403);
  let r = await sql(
    "UPDATE duos SET data=?,revision=revision+1 WHERE id=? AND revision=?",
    JSON.stringify(data),
    row.id,
    rev,
  ).run();
  return r.meta.changes
    ? reply({ me, ...data, rev: rev + 1 })
    : error("Hay cambios nuevos. Vuelve a intentarlo.", 409);
}
export default {
  async fetch(req, env) {
    let path = new URL(req.url).pathname;
    if (path === "/api") return api(req, env.DB);
    if (path === "/manifest.webmanifest")
      return new Response(
        JSON.stringify({
          id: "/",
          name: "Dúo Quest",
          short_name: "DúoQuest",
          start_url: "/",
          display: "standalone",
          background_color: "#171624",
          theme_color: "#11111c",
          icons: [192, 512].map((n) => ({
            src: "/" + n + ".png",
            sizes: n + "x" + n,
            type: "image/png",
          })),
        }),
        { headers: { "Content-Type": "application/manifest+json" } },
      );
    if (path === "/sw.js")
      return new Response(
        "self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));self.addEventListener('fetch',e=>{if(e.request.mode==='navigate')e.respondWith(fetch(e.request).catch(()=>new Response('Conéctate a internet y vuelve a abrir Dúo Quest.',{headers:{'Content-Type':'text/plain;charset=UTF-8'}})))})",
        { headers: { "Content-Type": "text/javascript" } },
      );
    if (path === "/192.png" || path === "/512.png")
      return new Response(
        Uint8Array.from(atob(icons[path]), (x) => x.charCodeAt(0)),
        { headers: { "Content-Type": "image/png" } },
      );
    if (path === "/individual")
      return new Response(soloPage, {
        headers: { ...headers, "Content-Type": "text/html; charset=utf-8" },
      });
    if (path !== "/") return new Response("", { status: 404 });
    return new Response(page, {
      headers: { ...headers, "Content-Type": "text/html; charset=utf-8" },
    });
  },
};
