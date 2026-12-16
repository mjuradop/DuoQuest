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
    "Walk for 20 minutes",
    "Finish a strength circuit",
    "Plan tomorrow’s workout",
    "Build my weekly workout plan",
  ],
  [
    "Study for 30 minutes",
    "Solve a problem without checking my notes",
    "Review yesterday’s lesson",
    "Explain a difficult topic in my own words",
  ],
  [
    "Finish a pending task",
    "Focus for 25 minutes",
    "Set three priorities for tomorrow",
    "Wrap up an unfinished project",
  ],
  [
    "Log today’s expenses",
    "Review my subscriptions",
    "Schedule my next savings transfer",
    "Plan my monthly budget",
  ],
  [
    "Call a friend",
    "Start a conversation with someone new",
    "Plan an outing with friends",
    "Host a group meetup",
  ],
  [
    "Write a note to my partner",
    "Plan a surprise",
    "Set aside an afternoon for us",
    "Plan a special date",
  ],
];
const daysLabel = (n) => n + (n === 1 ? " day" : " days");
const missionsLabel = (n) => n + (n === 1 ? " quest" : " quests");
let onHero = ["#character", "#personaje"].includes(location.hash),
  branch = 2,
  summary;
const rank = (n) =>
  n >= 20
    ? "Legend"
    : n >= 10
      ? "Veteran"
      : n >= 5
        ? "Specialist"
        : n >= 2
          ? "Explorer"
          : "Beginner";
function view(v) {
  shopping = false;
  onHero = v;
  history.replaceState(null, "", v ? "#character" : location.pathname);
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
    "🔥 " + summary.streak + (summary.streak === 1 ? " day" : " days");
  document.querySelector("h1").textContent = onHero
    ? "My character"
    : "My quests";
  if (onHero) drawHero();
  if (shopping) {
    document.querySelector("h1").textContent = "My shop";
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
      d.toLocaleDateString("en-US", { weekday: "short" }).slice(0, 2) +
      "<b>" +
      d.getDate() +
      "</b>" +
      (checked ? "✓" : "·") +
      "</span>";
    d.setDate(d.getDate() + 1);
  }
  show(
    "Daily streak",
    "<p>Current · " +
      daysLabel(summary.streak) +
      " &nbsp; Best · " +
      daysLabel(summary.best) +
      "</p><div class=week>" +
      week +
      "</div><p>" +
      (summary.days.has(day())
        ? "Today counts! Come back tomorrow to extend your streak."
        : "Complete a quest today to " +
          (summary.streak ? "continue" : "start") +
          " your streak.") +
      "</p><p>Finish at least one task each day to build your streak. Skip a full day and the streak resets.</p><button class=action onclick=\"view(false);document.querySelector('dialog').close()\">View quests</button>",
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
  const names = ["First step", "Practice", "Consistency", "Mastery"];
  const rules = [
    "1 quest",
    "3 quests",
    "2 different days",
    "6 quests over at least 2 days",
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
    "<div><small>Level " +
    summary.level +
    "</small><h2>" +
    rank(summary.level) +
    "</h2><span>" +
    summary.total * 50 +
    " XP · " +
    summary.unlocked +
    "/24 skills</span></div></div><h3>Attributes</h3>" +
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
    '<p>Each quest adds 50 XP to your character and its attribute. Level up every four quests.</p></div><div class=tree style="--accent:' +
    c +
    '"><small>Skill tree</small><h2>' +
    traits[branch] +
    "</h2><div class=totals>" +
    missionsLabel(b.n) +
    " · " +
    daysLabel(b.days.size) +
    " · " +
    b.nodes.filter(Boolean).length +
    "/4 unlocked</div><div class=nodes>" +
    node(0) +
    "<div class=fork></div><div class=split>" +
    node(1) +
    node(2) +
    '</div><div class="fork flip"></div>' +
    node(3) +
    '</div><p>Choose a skill to see its challenge. Meet the requirements in this branch to unlock it.</p><button class=action onclick="train(0)">Train ' +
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
    "Complete one quest for this attribute.",
    "Complete three quests for this attribute.",
    "Complete quests for this attribute on two different days.",
    "Complete six quests for this attribute across at least two days.",
  ];
  show(
    ["First step", "Practice", "Consistency", "Mastery"][i],
    "<p>" +
      traits[branch] +
      " · " +
      (open ? "Unlocked" : "Locked") +
      "</p><p>" +
      conditions[i] +
      "</p><p>You have completed " +
      missionsLabel(b.n) +
      " across " +
      daysLabel(b.days.size) +
      ".</p><small>Challenge</small><p>" +
      paths[branch][i] +
      "</p><button class=action id=challenge>" +
      (open ? "Add challenge" : "Train to unlock") +
      "</button>",
  );
  $("challenge").onclick = () => train(open ? i : 0);
}
