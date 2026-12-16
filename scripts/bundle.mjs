import { readFileSync as read, appendFileSync } from "node:fs";
let icons = {};
for (let n of [192, 512])
  icons["/" + n + ".png"] = read("web/" + n + ".png", "base64");
const file = (n) => read("web/" + n, "utf8");
let points = file("places.json");
const html = file("index.html")
  .replace("/*leaflet*/", () => file("vendor/leaflet.css"))
  .replace("/*library*/", () => file("vendor/leaflet.js") + "\n")
  .replace(
    "/*geo*/",
    () =>
      "const poi=" +
      points.replaceAll("<", "\\u003c") +
      ", demos=[" +
      file("route0.json") +
      "," +
      file("route1.json") +
      "];\n" +
      file("geo.js"),
  )
  .replace("/*skin*/", () => file("geo.css"));
new Function(html.split("<script>").pop().split("</script>")[0]);
appendFileSync(
  "dist/server/index.js",
  "\nconst poi=" +
    points +
    ",icons=" +
    JSON.stringify(icons) +
    ",page=" +
    JSON.stringify(html) +
    ";",
);
const storeData = "const catalog=" + file("catalog.json") + ";";
appendFileSync("dist/server/index.js", "\n" + storeData);
const individual = file("solo.html")
  .replace("/*shop*/", () => storeData + file("shop.js"))
  .replace("/*storeSkin*/", () => file("shop.css"))
  .replace("/*stats*/", () => file("stats.js") + "\n" + file("character.js"))
  .replace("/*character*/", () => file("character.css"));
new Function(individual.split("<script>")[1].split("</script>")[0]);
appendFileSync(
  "dist/server/index.js",
  "\nconst soloPage=" + JSON.stringify(individual) + ";",
);
