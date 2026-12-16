const colors = [
  "#ff926f",
  "#91ceff",
  "#ffdb69",
  "#70e3b0",
  "#c8a2ff",
  "#ff82b2",
];
const emblems = ["⚡", "✦", "◎", "◆", "✧", "♥"];
const paths = [
  [
    "Caminar 20 minutos",
    "Completar un circuito de fuerza",
    "Preparar la rutina de mañana",
    "Diseñar mi plan de entrenamiento semanal",
  ],
  [
    "Estudiar 30 minutos",
    "Resolver un problema sin consultar apuntes",
    "Repasar lo aprendido ayer",
    "Explicar un tema difícil con mis propias palabras",
  ],
  [
    "Terminar una tarea pendiente",
    "Trabajar 25 minutos sin distracciones",
    "Preparar mis tres prioridades de mañana",
    "Cerrar un proyecto pendiente",
  ],
  [
    "Registrar los gastos de hoy",
    "Revisar mis suscripciones",
    "Programar mi próximo ahorro",
    "Preparar el presupuesto mensual",
  ],
  [
    "Llamar a un amigo",
    "Iniciar una conversación con alguien nuevo",
    "Organizar una salida con amigos",
    "Organizar una reunión de mi grupo",
  ],
  [
    "Escribir una nota para mi pareja",
    "Preparar una sorpresa",
    "Reservar una tarde para los dos",
    "Planear una cita especial",
  ],
];
const daysLabel = (n) => n + (n === 1 ? " día" : " días");
const missionsLabel = (n) => n + (n === 1 ? " misión" : " misiones");
let onHero = location.hash === "#personaje",
  branch = 2,
  summary;
const rank = (n) =>
  n >= 20
    ? "Leyenda"
    : n >= 10
      ? "Veterano"
      : n >= 5
        ? "Especialista"
        : n >= 2
          ? "Explorador"
          : "Principiante";
function view(v) {
  shopping = false;
  onHero = v;
  history.replaceState(null, "", v ? "#personaje" : location.pathname);
  if (!ready) return;
  updateHero();
}
function updateHero() {
  summary = stats(items, day());
  $("coins").textContent = "◉ " + wallet.coins;
  $("store").hidden = !shopping;
  $("shopTab").setAttribute("aria-pressed", shopping);
  $("board").hidden = onHero || shopping;
  $("character").hidden = !onHero;
  $("tasksTab").setAttribute("aria-pressed", !onHero && !shopping);
  $("heroTab").setAttribute("aria-pressed", onHero);
  $("streak").textContent =
    "🔥 " + summary.streak + (summary.streak === 1 ? " día" : " días");
  document.querySelector("h1").textContent = onHero
    ? "Mi personaje"
    : "Mis misiones";
  if (onHero) drawHero();
  if (shopping) {
    document.querySelector("h1").textContent = "Mi tienda";
    drawStore();
  }
}
function showStreak() {
  if (!summary) return;
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - 6);
  let week = "";
  for (let i = 0; i < 7; i++) {
    let checked = summary.days.has(day(d));
    week +=
      '<span class="' +
      (checked ? "lit" : "") +
      '">' +
      d.toLocaleDateString("es-MX", { weekday: "short" }).slice(0, 2) +
      "<b>" +
      d.getDate() +
      "</b>" +
      (checked ? "✓" : "·") +
      "</span>";
    d.setDate(d.getDate() + 1);
  }
  show(
    "Racha diaria",
    "<p>Actual · " +
      daysLabel(summary.streak) +
      " &nbsp; Récord · " +
      daysLabel(summary.best) +
      "</p><div class=week>" +
      week +
      "</div><p>" +
      (summary.days.has(day())
        ? "¡Hoy ya cuenta! Vuelve mañana para sumar otro día."
        : "Completa una misión hoy para " +
          (summary.streak ? "continuar" : "iniciar") +
          " tu racha.") +
      "</p><p>Cuenta un día por cada fecha con al menos una tarea terminada. Si pasa un día entero sin completar ninguna, la racha vuelve a cero.</p><button class=action onclick=\"view(false);document.querySelector('dialog').close()\">Ver misiones</button>",
  );
}
function avatar(lvl, look = wallet.look) {
  const glyph = [
    "    aaa   aa    ",
    "   aaaabbbaaa   ",
    "  aaaaaaaaaaaa  ",
    "  aaccccccccaa  ",
    " aaccccccccccaa ",
    " aacddddddddcaa ",
    "  addeeddeedda  ",
    "  addeeddeedda  ",
    "   adddddddda   ",
    "   aacccccca    ",
    "  acccccccccca  ",
    " acbaaaeeaaabca ",
    " adbaaeeeeaabda ",
    "  aaaaaaaaaaaa  ",
    "   abba  abba   ",
    "  aaaaa  aaaaa  ",
  ];
  if (look === 1) {
    glyph[10] = "  acccceccccca  ";
    glyph[11] = " acbccceccccbca ";
    glyph[12] = " adbccceccccbda ";
  }
  if (look === 2) {
    glyph[6] = "  abbccbbccbba  ";
    glyph[10] = "  acbeebbeebca  ";
  }
  if (look === 3) {
    glyph[0] = "  c    cc    c  ";
    glyph[1] = "  cccccccccccc  ";
    glyph[2] = "  ccbbccccbbcc  ";
    glyph[11] = " acbaaceecaabca ";
  }
  const palette = {
    a: "#131022",
    b: catalog[look][4] || "#544885",
    c: catalog[look][3] || colors[(lvl - 1) % 6],
    d: "#ffc79b",
    e: "#fff5cd",
  };
  return (
    '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">' +
    glyph
      .map((r, y) =>
        [...r]
          .map((k, x) =>
            k === " "
              ? ""
              : '<rect x="' +
                x +
                '" y="' +
                y +
                '" width="1" height="1" fill="' +
                palette[k] +
                '"/>',
          )
          .join(""),
      )
      .join("") +
    "</svg>"
  );
}
function drawHero() {
  let b = summary.branches[branch],
    c = colors[branch];
  const names = ["Primer paso", "Práctica", "Constancia", "Dominio"];
  const rules = [
    "1 misión",
    "3 misiones",
    "2 días distintos",
    "6 misiones en 2 días o más",
  ];
  const node = (i) =>
    '<button class="node ' +
    (b.nodes[i] ? "lit" : "") +
    '" onclick="skill(' +
    i +
    ')"><strong>' +
    (b.nodes[i] ? "✓ " : "◇ ") +
    names[i] +
    "</strong><span>" +
    rules[i] +
    "</span></button>";
  $("character").innerHTML =
    "<div class=sheet><div class=identity>" +
    avatar(summary.level) +
    "<div><small>Nivel " +
    summary.level +
    "</small><h2>" +
    rank(summary.level) +
    "</h2><span>" +
    summary.total * 50 +
    " XP · " +
    summary.unlocked +
    "/24 habilidades</span></div></div><h3>Atributos</h3>" +
    traits
      .map((name, i) => {
        let v = summary.branches[i];
        return (
          '<button class=attribute style="--accent:' +
          colors[i] +
          '" aria-pressed="' +
          (branch === i) +
          '" onclick="branch=' +
          i +
          ';drawHero()"><b>' +
          emblems[i] +
          " " +
          name +
          "</b><span>" +
          v.n * 50 +
          " XP</span><span>›</span></button>"
        );
      })
      .join("") +
    '<p>Cada misión suma 50 XP al personaje y a su atributo. Subes de nivel cada cuatro misiones.</p></div><div class=tree style="--accent:' +
    c +
    '"><small>Árbol de habilidades</small><h2>' +
    traits[branch] +
    "</h2><div class=totals>" +
    missionsLabel(b.n) +
    " · " +
    daysLabel(b.days.size) +
    " · " +
    b.nodes.filter(Boolean).length +
    "/4 desbloqueadas</div><div class=nodes>" +
    node(0) +
    "<div class=fork></div><div class=split>" +
    node(1) +
    node(2) +
    '</div><div class="fork flip"></div>' +
    node(3) +
    '</div><p>Elige una habilidad para ver su reto. Las habilidades se activan al cumplir los requisitos de esta rama.</p><button class=action onclick="train(0)">Entrenar ' +
    traits[branch] +
    "</button></div>";
}
function train(i) {
  const t = { title: paths[branch][i], trait: branch, due: day(), place: "" };
  edit(null, t);
}
function skill(i) {
  const b = summary.branches[branch],
    open = b.nodes[i];
  let conditions = [
    "Completa una misión de este atributo.",
    "Completa tres misiones de este atributo.",
    "Completa misiones de este atributo en dos fechas distintas.",
    "Completa seis misiones de este atributo en al menos dos fechas distintas.",
  ];
  show(
    ["Primer paso", "Práctica", "Constancia", "Dominio"][i],
    "<p>" +
      traits[branch] +
      " · " +
      (open ? "Desbloqueada" : "Bloqueada") +
      "</p><p>" +
      conditions[i] +
      "</p><p>Llevas " +
      missionsLabel(b.n) +
      " en " +
      daysLabel(b.days.size) +
      ".</p><small>Reto</small><p>" +
      paths[branch][i] +
      "</p><button class=action id=challenge>" +
      (open ? "Agregar reto" : "Entrenar para desbloquear") +
      "</button>",
  );
  $("challenge").onclick = () => train(open ? i : 0);
}
