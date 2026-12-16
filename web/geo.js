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
    '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> · Rutas OSRM',
  maxZoom: 19,
  updateWhenIdle: true,
}).addTo(geo);
let loaded = false;
tiles.on("tileload", () => (loaded = true));
tiles.on("tileerror", () => {
  if (!loaded) $("sync").textContent = "No se pudo cargar el mapa base";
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
    poi[-1] = [city, t.type, "Punto elegido", t.place || "", ...t.point];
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
  $("gps").textContent = mode || "Usar GPS";
}
function switchCity(i) {
  if (official(current()) && chosen && chosen[0] !== i)
    return toast("El destino de esta misión ya está confirmado.");
  if (official(current()) && current().point)
    return toast("El destino está fijado en el mapa.");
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
      ? "Mi ubicación"
      : mode
        ? "Inicio manual"
        : "Inicio de ejemplo",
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
    $("routeInfo").textContent = mode || "Origen de ejemplo · Cambiar";
    return;
  }
  let prefix = mode || "Ejemplo";
  if (!position && dest === defaults[city]) return paint(demos[city], prefix);
  let k = origin().join(",") + "-" + coords(chosen).join(",");
  if (cache.has(k)) return paint(cache.get(k), prefix);
  $("routeInfo").textContent = prefix + " · Calculando ruta…";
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
            "Sin ruta · " + km(distance(chosen)) + " en línea recta";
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
  $("routeInfo").innerHTML = prefix + " · <b>" + km(meters) + "</b> en auto";
  centerMap();
}
function originMenu() {
  show(
    "Punto de partida",
    "<p>Elige un origen en " +
      cities[city] +
      ". Tu pareja verá el destino que aceptes. Tu ubicación no se guarda en el perfil.</p><p class=tiny>Para calcular la ruta, tu navegador envía el origen y el destino a OSRM. OpenStreetMap recibe el área del mapa que consultas. El GPS se consulta una vez.</p>" +
      button("Usar mi ubicación", "locateMe()") +
      button("Marcar inicio en el mapa", "manual()", "secondary") +
      button("Volver al ejemplo", "resetOrigin()", "secondary"),
  );
}
function manual() {
  watch++;
  $("modal").close();
  setting = true;
  toast("Toca una calle del mapa para fijar el inicio.");
}
function choosePoint() {
  watch++;
  $("modal").close();
  setting = "destination";
  toast("Toca en el mapa el destino que verá tu pareja.");
}
function setPoint(p) {
  if (setting !== "destination") return setOrigin(p, "Manual");
  if (p[0] < 31.55 || p[0] > 32.03 || p[1] < -106.68 || p[1] > -106.1)
    return toast("Elige un destino en la región.");
  setting = false;
  poi[-1] = [
    city,
    current()?.type,
    "Punto elegido",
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
    toast("Elige un punto en Juárez o El Paso.");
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
      Error("El GPS no está disponible. Marca un inicio en el mapa."),
    );
  $("modal").close();
  let id = ++watch;
  setting = false;
  toast("Buscando tu ubicación…");
  navigator.geolocation.getCurrentPosition(
    (p) => {
      if (id === watch) {
        $("toast").hidden = true;
        setOrigin([p.coords.latitude, p.coords.longitude], "GPS");
      }
    },
    () => {
      if (id === watch) {
        toast("GPS sin acceso. Puedes marcar el inicio en el mapa.");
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
        ? "Florerías"
        : a?.type || "Cafeterías")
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
      " en línea recta"
    : "Buscar en Google Maps";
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
    locked ? "Destino" : "Lugares cercanos",
    "<p class=tiny>" +
      cities[city] +
      " · " +
      (mode || "Inicio de ejemplo") +
      '. Distancias en línea recta. Confirma horarios antes de salir.</p><a class=action href="' +
      esc(mapsURL(a)) +
      '" target=_blank rel=noopener>' +
      esc(chosen ? "Ir a " + chosen[2] : "Buscar " + lookup(a)) +
      "</a>" +
      (!locked
        ? (a
            ? button("Marcar destino en el mapa", "choosePoint()", "secondary")
            : "") + button("Cambiar inicio", "originMenu()", "secondary")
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
      "<p class=tiny>Selección de OpenStreetMap · diciembre de 2026. El catálogo puede estar incompleto.</p>",
  );
}
