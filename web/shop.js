const emptyWallet = () => ({
  coins: 0,
  owned: [0, 4],
  home: 4,
  look: 0,
  rewards: [],
  history: [],
});
let wallet = emptyWallet(),
  shopping = location.hash === "#tienda",
  section = "look";
function openStore() {
  shopping = true;
  onHero = false;
  history.replaceState(null, "", "#tienda");
  if (ready) updateHero();
}
function room(id) {
  const [, , , wall, sky] = catalog[id];
  let pixels = "";
  function rect(x, y, w, h, c) {
    pixels +=
      '<rect x="' +
      x +
      '" y="' +
      y +
      '" width="' +
      w +
      '" height="' +
      h +
      '" fill="' +
      c +
      '"/>';
  }
  const dark = "#171632",
    light = "#fcd9a8";
  rect(0, 0, 160, 80, wall);
  rect(0, 61, 160, 19, dark);
  for (let i = 0; i < 5; i++) rect(0, 62 + i * 4, 160, 3, "#463254");
  let left = id === 4 ? 40 : 12,
    width = 160 - 2 * left;
  rect(left - 3, 5, width + 6, 50, dark);
  rect(left, 8, width, 44, sky);
  for (let i = 0; i < 6; i++)
    rect(
      left,
      8 + i * 4,
      width,
      4,
      ["#4a388c", "#694bad", "#9853ab", "#ca5c9b", "#f37992", "#fd9588"][i],
    );
  if (id === 5) rect(left, 8, width, 28, "#283d71");
  pixels +=
    '<circle cx="99" cy="23" r="9" fill="' +
    (id === 5 ? "#f2f4cd" : "#ffe894") +
    '"/>';
  for (let x = left; x < left + width; x += 8) {
    let y = 32 + Math.abs((x * 17) % 13);
    rect(x, y, 8, 52 - y, "#393058");
    for (let j = y + 2; j < 50; j += 4) rect(x + 3, j, 2, 1, sky);
  }
  for (let x = left + 24; x < left + width; x += 28) rect(x, 7, 2, 46, dark);
  rect(79, 7, 2, 47, dark);
  rect(left, 49, width, 4, dark);
  rect(42, 68, 81, 9, sky);
  rect(45, 70, 75, 5, wall);
  rect(11, 47, 44, 19, dark);
  rect(13, 45, 40, 12, sky);
  rect(9, 55, 48, 10, "#b24578");
  rect(14, 55, 38, 5, "#ff86aa");
  rect(15, 48, 10, 8, light);
  rect(25, 50, 10, 6, wall);
  rect(111, 54, 39, 4, light);
  rect(114, 58, 3, 10, dark);
  rect(145, 58, 3, 10, dark);
  rect(120, 39, 20, 13, dark);
  rect(122, 41, 16, 9, sky);
  rect(129, 51, 3, 3, dark);
  if (id !== 4) {
    rect(60, 51, 2, 11, "#8cdb83");
    rect(56, 46, 5, 8, "#619d62");
    rect(62, 42, 4, 11, "#8cdb83");
    rect(56, 58, 10, 8, light);
  }
  if (id === 6) {
    for (let x of [33, 130]) {
      rect(x, 0, 1, 12, dark);
      rect(x - 4, 12, 9, 5, light);
      rect(x - 2, 17, 5, 2, "#fff3b7");
    }
  }
  return (
    '<svg class=room viewBox="0 0 160 80" shape-rendering="crispEdges" aria-hidden="true">' +
    pixels +
    "</svg>"
  );
}
function drawStore() {
  const current = wallet.home,
    look = wallet.look;
  $("store").innerHTML =
    "<div class=storegrid><aside><div class=flat>" +
    room(current) +
    "<div class=tenant>" +
    avatar(summary.level) +
    "</div></div><div class=caption><small>Mi apartamento</small><h2>" +
    catalog[current][1] +
    "</h2><p>Atuendo · " +
    catalog[look][1] +
    "</p></div></aside><div class=shopbody><div class=storetabs>" +
    ["look", "home", "reward"]
      .map(
        (k, i) =>
          '<button aria-pressed="' +
          (section === k) +
          '" onclick="category(\'' +
          k +
          "')\">" +
          ["Ropa", "Viviendas", "Premios"][i] +
          "</button>",
      )
      .join("") +
    "</div><div id=goods></div></div></div>";
  if (section === "reward") return rewards();
  $("goods").innerHTML =
    catalog
      .map(([slot, name, cost], i) => {
        if (slot !== section) return "";
        let active = wallet[slot] === i,
          owned = wallet.owned.includes(i),
          need = !owned && wallet.coins < cost;
        return (
          "<div class=product><div class=preview>" +
          (slot === "look" ? avatar(summary.level, i) : room(i)) +
          "</div><div><strong>" +
          name +
          "</strong><span>" +
          (owned ? "En tu colección" : "◉ " + cost) +
          "</span></div><button " +
          (active || need ? "disabled" : "") +
          ' onclick="equip(' +
          i +
          ')">' +
          (active
            ? "En uso"
            : owned
              ? "Usar"
              : need
                ? "Faltan " + (cost - wallet.coins)
                : "Comprar") +
          "</button></div>"
        );
      })
      .join("") +
    "<p>Ganas 10 monedas la primera vez que completas cada tarea. La ropa y los apartamentos que compres se quedan en tu colección.</p>";
}
function category(v) {
  section = v;
  drawStore();
}
function equip(i) {
  const [, name, cost] = catalog[i];
  if (wallet.owned.includes(i))
    return save("equip", { sku: i }, () => notice("En uso · " + name));
  show(
    "Confirmar compra",
    "<p>" +
      name +
      " cuesta " +
      cost +
      " monedas. Te quedarán " +
      (wallet.coins - cost) +
      ".</p><button id=buy class=action>Comprar y usar</button>",
  );
  $("buy").onclick = () =>
    save("equip", { sku: i }, () => notice("En uso · " + name));
}
function rewards() {
  $("goods").innerHTML =
    '<p>Elige premios que puedas darte, como una tarde de cine. El canje descuenta monedas y deja un registro. Tú decides cómo disfrutar el premio.</p><button class=action onclick="newReward()">+ Crear premio</button>' +
    wallet.rewards
      .map(
        (r, i) =>
          "<div class=product><div><strong>" +
          esc(r.title) +
          "</strong><span>◉ " +
          r.price +
          '</span></div><button onclick="redeem(' +
          i +
          ')" ' +
          (wallet.coins < r.price ? "disabled" : "") +
          ">" +
          (wallet.coins < r.price
            ? "Faltan " + (r.price - wallet.coins)
            : "Canjear") +
          '</button><button class=trash aria-label="Retirar premio" onclick="redeem(' +
          i +
          ',true)">×</button></div>',
      )
      .join("") +
    (wallet.history.length
      ? "<h3>Últimos canjes</h3>" +
        wallet.history
          .map(
            (r) =>
              "<div class=receipt>" +
              esc(r.title) +
              "<span>−" +
              r.price +
              " ◉ · " +
              fmt(day(new Date(r.date))) +
              "</span></div>",
          )
          .join("")
      : "");
}
function newReward() {
  show(
    "Nuevo premio",
    '<form id=rewardForm><label>Nombre<input required maxlength=75 name=prize placeholder="Un café especial"></label><label>Precio en monedas<input name=price type=number required min=1 max=15000 step=1 value=20></label><button class=action>Guardar premio</button></form>',
  );
  $("rewardForm").onsubmit = (e) => {
    e.preventDefault();
    save(
      "reward",
      { title: e.target.prize.value, price: Number(e.target.price.value) },
      () => notice("Premio guardado"),
    );
  };
}
function redeem(i, remove = false) {
  let r = wallet.rewards[i];
  show(
    remove ? "Retirar premio" : "Canjear premio",
    "<p>" +
      esc(r.title) +
      "</p><p>" +
      (remove
        ? "Se quitará de tu catálogo. Conservarás los canjes anteriores."
        : "Usarás " +
          r.price +
          " monedas. Quedarán " +
          (wallet.coins - r.price) +
          ".") +
      "</p><button class=action id=confirmPrize>" +
      (remove ? "Retirar" : "Confirmar canje") +
      "</button>",
  );
  $("confirmPrize").onclick = () =>
    save(remove ? "retire" : "redeem", { id: r.id }, () =>
      notice(remove ? "Premio retirado" : "¡Premio canjeado!"),
    );
}
