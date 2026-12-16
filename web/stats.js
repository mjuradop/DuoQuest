const traits = [
  "Strength",
  "Intelligence",
  "Discipline",
  "Finance",
  "Charisma",
  "Romance",
];
function guess(s) {
  const v = s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (/date night|partner|girlfriend|boyfriend|spouse|anniversary|flowers|novi[oa]|pareja|aniversario|romantic|flores|espos[oa]/.test(v)) return 5;
  if (/budget|money|bank|bills?|expense|savings?|finance|subscription|ahorr|presupuesto|gasto|banco|finanz|pagar|dinero|factura/.test(v))
    return 3;
  if (
    /exercise|walk|\brun(?:ning)?\b|swim|cycling|workout|strength|weights|entren|gimnasio|pesas|correr|trotar|caminar|gym|ejercicio|yoga|nadar|bici/.test(
      v,
    )
  )
    return 0;
  if (
    /stud(y|ies)|reading|\bread\b|book|exam|learn|class|code|coding|lesson|course|estudi|leer|libro|examen|aprender|programa|curso|clase|repasar|codigo|python/.test(
      v,
    )
  )
    return 1;
  if (/friend|call|meet|family|visit|amig|llamar|reunion|familia|visitar|convivir|networking/.test(v))
    return 4;
  return 2;
}
const attr = (t) =>
  Number.isInteger(t.trait) && t.trait >= 0 && t.trait < 6
    ? t.trait
    : guess(t.title);
const dateOf = (t) => t.completedDay || day(new Date(t.done));
function stats(list, today) {
  const days = new Set(),
    branches = traits.map(() => ({ n: 0, days: new Set() }));
  let total = 0;
  for (const t of list)
    if (t.done) {
      const d = dateOf(t),
        branch = branches[attr(t)];
      days.add(d);
      branch.days.add(d);
      branch.n++;
      total++;
    }
  const serial = (d) => Math.floor(Date.parse(d + "T00:00:00Z") / 86400000);
  let run = 0,
    last = -Infinity,
    best = 0;
  for (const d of [...days].sort()) {
    const i = serial(d);
    run = i === last + 1 ? run + 1 : 1;
    last = i;
    best = Math.max(best, run);
  }
  for (const b of branches)
    b.nodes = [
      b.n >= 1,
      b.n >= 3,
      b.days.size >= 2,
      b.n >= 6 && b.days.size >= 2,
    ];
  return {
    total,
    level: 1 + Math.floor(total / 4),
    branches,
    days,
    best,
    streak: serial(today) - last <= 1 ? run : 0,
    unlocked: branches.flatMap((b) => b.nodes).filter(Boolean).length,
  };
}
