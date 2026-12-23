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
  if (o.fill) data = data.map(r => r.map(v => v.trim() ? v : o.fill));
  if (o.dedupe) data = [...new Map(data.map(r => [JSON.stringify(r), r])).values()];
  return [head, ...data];
}
const toCSV = rows => rows.map(r => r.map(v => /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v).join(",")).join("\n");

if (typeof document !== "undefined") {
  const $ = id => document.getElementById(id);
  let raw = [], result = [];
  function update() {
    if (raw.length < 2) { $("status").textContent = "Choose a CSV with a header row and data."; $("out").replaceChildren(); $("save").disabled = true; return; }
    result = clean(raw, { trim: $("trim").checked, dedupe: $("dedupe").checked, fill: $("fill").value });
    $("status").textContent = `${raw.length - 1} rows in, ${result.length - 1} rows out. Showing up to 20.`;
    $("out").replaceChildren(...result.slice(0, 21).map((r, i) => {
      const tr = document.createElement("tr");
      tr.append(...r.map(v => Object.assign(document.createElement(i ? "td" : "th"), { textContent: v })));
      return tr;
    }));
    $("save").disabled = false;
  }
  const load = text => { raw = parseCSV(text.replace(/^\uFEFF/, "")); update(); };
  $("file").onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    if (f.size > 2e6) { $("status").textContent = "Choose a file under 2 MB."; return; }
    load(await f.text());
  };
  $("sample").onclick = () => load("name,city,marks\n Asha ,Salem,81\nRavi,,74\nRavi,,74\nMeena,  Erode ,");
  ["trim", "dedupe", "fill"].forEach(id => $(id).oninput = update);
  $("save").onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([toCSV(result)], { type: "text/csv" }));
    a.download = "cleaned.csv"; a.click();
  };
}
if (typeof module !== "undefined") module.exports = { parseCSV, clean, toCSV };
