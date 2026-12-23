function parseCSV(text) {
  const rows = [[]]; let cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { rows.at(-1).push(cell); cell = ""; }
    else if (c === "\n") { rows.at(-1).push(cell); cell = ""; rows.push([]); }
    else if (c !== "\r") cell += c;
  }
  rows.at(-1).push(cell);
  return rows.filter(r => r.some(v => v.trim()));
}

function clean(rows, o) {
  const [head, ...body] = rows.map(r => r.map(v => o.trim ? v.trim().replace(/\s+/g, " ") : v));
  let data = body.map(r => head.map((_, i) => r[i] ?? ""));
  if (o.dropEmpty) data = data.filter(r => r.every(v => v.trim()));
  if (o.letters) data = data.map(r => r.map(v => o.letters === "upper" ? v.toUpperCase() : o.letters === "lower" ? v.toLowerCase() : v.toLowerCase().replace(/(^|\s)\S/g, c => c.toUpperCase())));
  if (o.average) head.forEach((_, i) => {
    const nums = data.map(r => r[i]).filter(v => v.trim()).map(Number);
    if (!nums.length || !nums.every(Number.isFinite)) return;
    const mean = +(nums.reduce((a, b) => a + b) / nums.length).toFixed(2);
    data.forEach(r => { if (!r[i].trim()) r[i] = String(mean); });
  });
  if (o.fill) data = data.map(r => r.map(v => v.trim() ? v : o.fill));
  if (o.dedupe) data = [...new Map(data.map(r => [JSON.stringify(r), r])).values()];
  return [head, ...data];
}
const toCSV = rows => rows.map(r => r.map(v => /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v).join(",")).join("\n");

function profile([head, ...body]) {
  return head.map((name, i) => {
    const vals = body.map(r => (r[i] ?? "").trim()).filter(Boolean);
    const nums = vals.map(Number), numeric = vals.length > 0 && nums.every(Number.isFinite);
    return { name, missing: body.length - vals.length, unique: new Set(vals).size, type: numeric ? "number" : "text",
      min: numeric ? nums.reduce((a, b) => Math.min(a, b)) : "–",
      mean: numeric ? +(nums.reduce((a, b) => a + b) / nums.length).toFixed(2) : "–",
      max: numeric ? nums.reduce((a, b) => Math.max(a, b)) : "–" };
  });
}

if (typeof document !== "undefined") {
  const $ = id => document.getElementById(id);
  let raw = [], result = [];
  const make = (tag, text) => Object.assign(document.createElement(tag), { textContent: text });
  const row = (cells, tag) => { const tr = make("tr", ""); tr.append(...cells.map(c => make(tag, c))); return tr; };
  function preview() {
    const term = $("search").value.toLowerCase();
    const found = result.slice(1).filter(r => r.join(" ").toLowerCase().includes(term));
    $("out").replaceChildren(row(result[0], "th"), ...found.slice(0, 20).map(r => row(r, "td")));
    $("status").textContent = `${found.length} matching rows. Showing up to 20.`;
  }
  function update() {
    const ok = raw.length > 1;
    $("results").hidden = !ok;
    if (!ok) { $("status").textContent = "Choose a CSV with a header row and data."; return; }
    result = clean(raw, { trim: $("trim").checked, dedupe: $("dedupe").checked, dropEmpty: $("dropEmpty").checked,
      average: $("average").checked, letters: $("letters").value, fill: $("fill").value });
    const before = profile(raw), after = profile(result);
    const missing = p => p.reduce((n, c) => n + c.missing, 0);
    $("stats").replaceChildren(...[["Rows before", raw.length - 1], ["Rows after", result.length - 1], ["Missing before", missing(before)], ["Missing after", missing(after)]].map(([label, n]) => {
      const box = make("div", ""); box.append(make("b", n), make("span", label)); return box;
    }));
    $("profile").replaceChildren(row(["Column", "Type", "Missing", "Unique", "Min", "Mean", "Max"], "th"),
      ...after.map(c => row([c.name, c.type, c.missing, c.unique, c.min, c.mean, c.max], "td")));
    $("chart").replaceChildren(...before.map(c => {
      const line = make("div", ""), bar = make("meter", "");
      bar.max = raw.length - 1; bar.value = c.missing;
      line.append(make("span", c.name), bar, make("span", c.missing));
      return line;
    }));
    preview();
  }
  const load = text => { raw = parseCSV(text.replace(/^\uFEFF/, "")); update(); };
  async function open(f) {
    if (!f) return;
    if (f.size > 2e6 || !/\.csv$/i.test(f.name)) { $("status").textContent = "Choose a .csv file under 2 MB."; return; }
    load(await f.text());
  }
  $("file").onchange = e => open(e.target.files[0]);
  $("drop").ondragover = e => e.preventDefault();
  $("drop").ondrop = e => { e.preventDefault(); open(e.dataTransfer.files[0]); };
  $("sample").onclick = () => load("name,city,marks\n Asha ,salem,81\nRavi,,74\nRavi,,74\nMeena,  ERODE ,\nKumar,Ooty,90");
  ["trim", "dedupe", "dropEmpty", "average", "letters", "fill"].forEach(id => $(id).oninput = update);
  $("search").oninput = preview;
  const download = (name, rows) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([toCSV(rows)], { type: "text/csv" }));
    a.download = name; a.click();
  };
  $("save").onclick = () => download("cleaned.csv", result);
  $("report").onclick = () => download("report.csv", [["column", "type", "missing", "unique", "min", "mean", "max"],
    ...profile(result).map(c => [c.name, c.type, c.missing, c.unique, c.min, c.mean, c.max].map(String))]);
}
if (typeof module !== "undefined") module.exports = { parseCSV, clean, toCSV };
