# DúoQuest

DúoQuest turns personal tasks and shared errands into quests. The interface is in English. Task suggestions recognize both English and Spanish. Try the [individual demo](https://duo-quest-jrz-27.sharpchair258.chatgpt.site/individual) or the [two-player map](https://duo-quest-jrz-27.sharpchair258.chatgpt.site/).

## Try it locally

Use Node.js 24 with npm. The project uses built-in Node modules and a bundled copy of Leaflet. No install step or production credentials are required.

~~~sh
npm test
npm run dev
~~~

Open [individual mode](http://127.0.0.1:3000/individual). Add “Study programming” and complete it. Check the Intelligence branch under **Character**, then spend the first 10 coins on **Mint jacket** under **Shop**. Reopen and complete the same task to verify that its coins cannot be earned twice.

For [two-player mode](http://127.0.0.1:3000/), open one normal and one private browser window. Create a duo, enter the single-use code in the other window, and try requesting a coffee. The recipient selects a destination and marks the delivery. The requester confirms it.

The local database is in memory and resets on restart. Browser access keys persist. Use a clean browser profile for a fresh two-player demo.

## Engineering decisions

| Component | Responsibility |
| --- | --- |
| web/solo.html and web/stats.js | Task editing, calendar-day streaks, six attributes and 24 skill nodes |
| web/shop.js and web/catalog.json | Wardrobe, apartments and user-defined reward redemption |
| web/geo.js | City filters, nearby places, optional location and OSRM driving routes |
| worker/index.js | Fetch API handler, role checks, task state transitions and server-side purchase validation |
| drizzle/ | Ordered SQL migrations for the SQLite-compatible database |
| scripts/dev.mjs | Local HTTP server and a small in-memory SQLite adapter |
| scripts/test.mjs | Integration checks against the bundled handler and tests of progression rules |

### Why coins and XP use different rules

XP reflects tasks that are currently complete. Coins are awarded once per task. The server stores the paid flag, balance and inventory in one revision-checked update. Reopening a task can lower XP without reversing purchases. An outdated client receives HTTP 409 and must refresh. Existing completed tasks are credited when an older list first loads.

### Privacy and scope

Solo lists and duos use separate bearer keys. The server stores hashes of the keys. Anyone with the original key can use the corresponding profile, so keep it private. The development copy includes no live user database. Use fictional test data.

When using maps, map tiles come from OpenStreetMap and routes can send the endpoints to OSRM. An accepted destination is visible to the other player. Personal place links open Google Maps. The location catalog is a snapshot for Ciudad Juárez and El Paso.

This is a portfolio prototype. Whole-list JSON updates simplify consistency for small lists at the cost of rewriting each list. Before a wider rollout, add abuse controls, key rotation, offline handling and automated mobile UI coverage. Personal rewards are a self-managed log. No payments or third-party vouchers are involved.

## Attribution

- Leaflet 1.9.4 is bundled under the license in [web/vendor/LICENSE](web/vendor/LICENSE).
- Map data, the POI extract in web/places.json and example route data are based on © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Example driving paths were computed with [OSRM](https://project-osrm.org/).
- Development was assisted by AI. This source snapshot targets local demos and excludes deployment-specific configuration.
