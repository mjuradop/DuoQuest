const geo = L.map("scene", {
  zoomControl: false,
  attributionControl: false,
  minZoom: 9,
  maxZoom: 18,
  zoomSnap: 0.25,
  zoomAnimation: false,
}).setView([31.74, -106.445], 13);
L.control.attribution({ prefix: false }).addTo(geo);
const tiles = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
  attribution:
    '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> · OSRM routing',
  maxZoom: 19,
  updateWhenIdle: true,
}).addTo(geo);
let loaded = false;
tiles.on("tileload", () => (loaded = true));
tiles.on("tileerror", () => {
  if (!loaded) $("sync").textContent = "Map unavailable";
});
const markers = L.layerGroup().addTo(geo),
  lines = L.layerGroup().addTo(geo);
const cities = ["Ciudad Juárez", "El Paso"],
  base = [
    [31.7373, -106.4551],
    [31.7711, -106.5039],
  ],
  defaults = [10, 68];
const old = [
  "Káva, Av. de la Raza 5385",
  "Cafesote, Av. Abraham Lincoln 1093",
  "Café Calesa, Blvd. Teófilo Borunda 8681",
];
let city = Number(localStorage.duoCity === "1"),
  position = null,
  mode = "",
  choices = [],
  chosen = null,
  active = "",
  bounds = [],
  seq = 0,
  last = 0,
  cache = new Map(),
  setting = false,
  watch = 0,
  routeTimer;
const origin = () => position || base[city],
  coords = (p) => [p[4], p[5]],
  distance = (p) => L.latLng(origin()).distanceTo(coords(p));
const km = (d) =>
  d < 1000 ? Math.round(d) + " m" : (d / 1000).toFixed(1) + " km";
const official = (t) => t && t.stage > 0;
function prepare(t) {
  const id = t?.id || "free";
  if (active !== id) {
    setting = false;
    delete poi[-1];
  }
  if (t?.point)
    poi[-1] = [city, t.type, "Selected location", t.place || "", ...t.point];
  if (active !== id) {
    dest = 0;
    active = id;
  }
  if (official(t)) {
    dest = t.dest;
    if (poi[dest] && city !== poi[dest][0]) {
      city = poi[dest][0];
      position = null;
      mode = "";
    }
  }
  choices = Object.keys(poi)
    .map(Number)
    .filter(
      (i) => i > 0 && poi[i][0] === city && poi[i][1] === (t?.type || "Café"),
    )
    .sort((a, b) => distance(poi[a]) - distance(poi[b]));
  if (!official(t) && dest !== -1 && !choices.includes(dest))
    dest =
      (!position && choices.includes(defaults[city])
        ? defaults[city]
        : choices[0]) || 0;
  chosen = poi[dest] || null;
  if (state && t && t.from === state.me && !t.stage) {
    choices = [];
    chosen = null;
  }
  $("jrz").classList.toggle("on", !city);
  $("elp").classList.toggle("on", !!city);
  $("gps").textContent = mode || "Use GPS";
}
function switchCity(i) {
  if (official(current()) && chosen && chosen[0] !== i)
    return toast("The destination for this quest is confirmed.");
  if (official(current()) && current().point)
    return toast("The destination is pinned on the map.");
  city = i;
  localStorage.duoCity = i;
  resetOrigin();
}
function resetOrigin() {
  watch++;
  setting = false;
  mode = "";
  position = null;
  dest = 0;
  $("modal").close();
  render();
}
function centerMap() {
  const small = innerWidth <= 720,
    card = document.querySelector("article");
  $("scene").style.setProperty(
    "--below",
    small ? card.offsetHeight + 8 + "px" : "0px",
  );
  geo.invalidateSize({ pan: false });
  const left = small ? 24 : card.getBoundingClientRect().right + 65;
  let b = L.latLngBounds(bounds.length ? bounds : [origin()]);
  geo.fitBounds(b, {
    paddingTopLeft: [left, small ? 116 : 104],
    paddingBottomRight: [small ? 46 : 97, small ? 48 : 100],
    maxZoom: chosen ? 15 : 13,
    animate: false,
  });
}
window.addEventListener("resize", centerMap);
function marker(pt, name, style, symbol, click, always) {
  let m = L.marker(pt, {
    title: name,
    alt: name,
    zIndexOffset: style === "focus" ? 1100 : style ? 900 : 0,
    icon: L.divIcon({
      className: "mapmarker",
      iconSize: [40, 40],
      html: '<div class="marker ' + style + '">' + icon(symbol) + "</div>",
    }),
  }).addTo(markers);
  m.bindTooltip(esc(name), {
    permanent: always,
    direction: "top",
    offset: [0, -24],
    className: "poi " + (style ? "gold" : ""),
  });
  m.on("click", () => (setting ? setPoint(pt) : click()));
}
function drawMap() {
  markers.clearLayers();
  lines.clearLayers();
  clearTimeout(routeTimer);
  let token = ++seq;
  bounds = [origin()];
  const t = current();
  marker(
    origin(),
    mode === "GPS"
      ? "My location"
      : mode
        ? "Custom start"
        : "Sample start",
    "start",
    "player",
    originMenu,
    false,
  );
  const ids = official(t)
    ? [dest]
    : [dest, ...choices.filter((i) => i !== dest).slice(0, 16)];
  for (let i of ids) {
    let p = poi[i];
    if (!p) continue;
    marker(
      coords(p),
      p[2],
      i === dest ? "focus" : "",
      p[1] === "Café" ? "coffee" : "pin",
      () => {
        if (official(t)) destinations();
        else {
          pick(i);
          if (!t) destinations();
        }
      },
      i === dest,
    );
  }
  if (chosen) bounds.push(coords(chosen));
  centerMap();
  if (!chosen) {
    $("routeInfo").textContent = mode || "Sample start · Change";
    return;
  }
  let prefix = mode || "Sample";
  if (!position && dest === defaults[city]) return paint(demos[city], prefix);
  let k = origin().join(",") + "-" + coords(chosen).join(",");
  if (cache.has(k)) return paint(cache.get(k), prefix);
  $("routeInfo").textContent = prefix + " · Calculating route…";
  routeTimer = setTimeout(
    async () => {
      if (token !== seq) return;
      last = Date.now();
      try {
        let url =
          "https://router.project-osrm.org/route/v1/driving/" +
          [origin(), coords(chosen)]
            .map((p) => p.slice().reverse().join(","))
            .join(";") +
          "?overview=full&geometries=geojson";
        let r = await fetch(url, { signal: AbortSignal.timeout(10500) });
        let route = (await r.json()).routes[0];
        if (token !== seq) return;
        let result = [route.distance, route.geometry.coordinates];
        paint(result, prefix);
        cache.set(k, result);
      } catch {
        if (token === seq)
          $("routeInfo").textContent =
            "Route unavailable · " + km(distance(chosen)) + " straight-line distance";
      }
    },
    Math.max(220, 1150 - (Date.now() - last)),
  );
}
function paint([meters, path], prefix) {
  let route = path.map(([x, y]) => [y, x]);
  bounds.push(...route);
  for (let [color, weight] of [
    ["#221627", 11],
    ["#ffcb32", 7],
    ["#ffec8a", 3],
  ])
    L.polyline(route, {
      color,
      weight,
      interactive: false,
      className: weight === 7 ? "track" : "",
    }).addTo(lines);
  $("routeInfo").innerHTML = prefix + " · <b>" + km(meters) + "</b> by car";
  centerMap();
}
function originMenu() {
  show(
    "Starting point",
    "<p>Choose a starting point in " +
      cities[city] +
      ". Your partner sees the destination you accept. Your location is never saved to your profile.</p><p class=tiny>Your browser sends the start and destination to OSRM for routing. OpenStreetMap receives the map area you view. GPS checks your position once.</p>" +
      button("Use my location", "locateMe()") +
      button("Set start on map", "manual()", "secondary") +
      button("Use sample start", "resetOrigin()", "secondary"),
  );
}
function manual() {
  watch++;
  $("modal").close();
  setting = true;
  toast("Tap a street to set your starting point.");
}
function choosePoint() {
  watch++;
  $("modal").close();
  setting = "destination";
  toast("Tap the map to choose the destination your partner will see.");
}
function setPoint(p) {
  if (setting !== "destination") return setOrigin(p, "Manual");
  if (p[0] < 31.55 || p[0] > 32.03 || p[1] < -106.68 || p[1] > -106.1)
    return toast("Choose a destination in the region.");
  setting = false;
  poi[-1] = [
    city,
    current()?.type,
    "Selected location",
    "",
    ...p.map((n) => +n.toFixed(5)),
  ];
  pick(-1);
}
geo.on("click", (e) => {
  if (setting) setPoint([e.latlng.lat, e.latlng.lng]);
});
function setOrigin(p, label) {
  if (p[0] < 31.55 || p[0] > 32.03 || p[1] < -106.68 || p[1] > -106.1) {
    toast("Choose a point in Juárez or El Paso.");
    return;
  }
  position = p.map((x) => +x.toFixed(5));
  mode = label;
  setting = false;
  if (dest !== -1 && label === "GPS") dest = 0;
  render();
}
function locateMe() {
  if (!navigator.geolocation)
    return fail(
      Error("GPS unavailable. Set a starting point on the map."),
    );
  $("modal").close();
  let id = ++watch;
  setting = false;
  toast("Finding your location…");
  navigator.geolocation.getCurrentPosition(
    (p) => {
      if (id === watch) {
        $("toast").hidden = true;
        setOrigin([p.coords.latitude, p.coords.longitude], "GPS");
      }
    },
    () => {
      if (id === watch) {
        toast("GPS unavailable. Set your starting point on the map.");
        originMenu();
      }
    },
    { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 },
  );
}
function lookup(a) {
  return (
    a?.place ||
    (a?.type === "Café" && official(a)
      ? old[a.dest]
      : a?.type === "Flores"
        ? "Florists"
        : questNames[a?.type] || "Coffee shops")
  );
}
function mapsURL(a) {
  if (chosen)
    return (
      "https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=" +
      coords(chosen).join(",")
    );
  return (
    "https://www.google.com/maps/search/?api=1&query=" +
    encodeURIComponent(lookup(a) + " " + cities[city])
  );
}
function placeCard(a) {
  let subtitle = chosen
    ? (chosen[3] || cities[city]) +
      " · " +
      km(distance(chosen)) +
      " straight-line distance"
    : "Search Google Maps";
  return (
    '<button class=place onclick="destinations()">' +
    icon("pin") +
    "<span>" +
    esc(chosen?.[2] || lookup(a)) +
    "<em>" +
    esc(subtitle) +
    "</em></span>" +
    icon("next") +
    "</button>"
  );
}
function pick(i) {
  if (official(current())) return;
  dest = i;
  $("modal").close();
  render();
}
function destinations() {
  let a = current(),
    locked = official(a);
  let options = locked ? [] : choices;
  show(
    locked ? "Destination" : "Nearby places",
    "<p class=tiny>" +
      cities[city] +
      " · " +
      (mode || "Sample start") +
      '. Distances are straight-line estimates. Check hours before leaving.</p><a class=action href="' +
      esc(mapsURL(a)) +
      '" target=_blank rel=noopener>' +
      esc(chosen ? "Go to " + chosen[2] : "Search for " + lookup(a)) +
      "</a>" +
      (!locked
        ? (a
            ? button("Set destination on map", "choosePoint()", "secondary")
            : "") + button("Change start", "originMenu()", "secondary")
        : "") +
      options
        .map((i) =>
          button(
            esc(poi[i][2]) +
              "<small>" +
              km(distance(poi[i])) +
              " · " +
              esc(poi[i][3] || cities[city]) +
              "</small>",
            "pick(" + i + ")",
            "option " + (i === dest ? "chosen" : ""),
          ),
        )
        .join("") +
      "<p class=tiny>OpenStreetMap selection · December 2026. Some places may be missing.</p>",
  );
}
