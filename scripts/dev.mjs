import { DatabaseSync } from "node:sqlite";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import app from "../dist/server/index.js";
export function database() {
  const sql = new DatabaseSync(":memory:");
  sql.exec(readFileSync("drizzle/0000_duos.sql", "utf8"));
  sql.exec(readFileSync("drizzle/0001_solo.sql", "utf8"));
  sql.exec(readFileSync("drizzle/0002_wallet.sql", "utf8"));
  return {
    prepare(q) {
      return {
        bind(...values) {
          const st = sql.prepare(q);
          return {
            first: () => st.get(...values),
            run: () => ({ meta: st.run(...values) }),
          };
        },
      };
    },
  };
}
if (process.argv[1].endsWith("dev.mjs")) {
  const env = { DB: database() };
  createServer(async (req, res) => {
    let data = "";
    for await (const chunk of req) data += chunk;
    const r = await app.fetch(
      new Request("http://localhost" + req.url, {
        method: req.method,
        headers: req.headers,
        body: data || undefined,
      }),
      env,
    );
    res.writeHead(r.status, Object.fromEntries(r.headers));
    res.end(Buffer.from(await r.arrayBuffer()));
  }).listen(Number(process.env.PORT || 3000), "127.0.0.1", () =>
    console.log(
      "DuoQuest running at http://127.0.0.1:" +
        (process.env.PORT || 3000) +
        "/individual",
    ),
  );
}
