/** Convierte contenido/ en documentos de Foundry. Lo usan el compilador, las pruebas y las capturas. */
import { createHash } from "node:crypto";
import { EJEMPLOS, FRAGMENTOS, HABILIDADES, PANTALLA } from "../contenido/cartas.mjs";
const S = "assasinscreed", VERSION = "13.351", K = ["accion", "sigilo", "ingenio", "social"];
export const id = s => createHash("sha256").update(s).digest("base64").replace(/[^A-Za-z0-9]/g, "").slice(0, 16);
const img = n => `systems/${S}/assets/iconos/${n}.svg`, p = s => (s ? `<p>${s}</p>` : "");
const doc = (col, d, clave) => { const _id = id(`${col}:${clave}`); return { _id, _key: `!${col}!${_id}`, flags: {}, ownership: { default: 0 }, _stats: { coreVersion: VERSION, systemId: S }, ...d }; };
const item = (name, type, system, clave = `${type}:${name}`, i = { objeto: "light-backpack", habilidad: "checkered-diamond", fragmento: "gems" }[type]) => doc("items", { name, type, img: img(i), effects: [], folder: null, sort: 0, system }, clave);
const habilidad = n => { const [name, pag, efectos, texto] = HABILIDADES.find(h => h[0] === n); return item(name, "habilidad", { descripcion: p(texto), espacio: 0, pagina: `Manual del Ánimus, ${pag}`, efectos }); };
function actor(o) {
  const { d, baja, exp = 0, ...s } = o.system, v = Object.fromEntries(K.map((k, i) => [k, { valor: d[i] - (baja === k ? 1 : 0), danado: false }])), src = img(o.type === "descendiente" ? "dna1" : "crystal-ball");
  const a = doc("actors", { name: o.name, type: o.type, img: src, effects: [], folder: null, sort: 0, system: { ...s, descripcion: "", enfoques: v, ...(o.type === "descendiente" ? { exp } : {}), pista: { nivel: exp, gastados: Array(6).fill(false) } }, prototypeToken: { name: o.name, actorLink: true, disposition: 1, texture: { src } } }, o.name);
  const dentro = (x, i) => ({ ...x, _key: `!actors.items!${a._id}.${x._id}`, sort: i * 10 });
  return { ...a, items: [...o.objetos.map((n, i) => dentro(item(n, "objeto", { descripcion: "", caracteristico: i < 2, temporal: false }, `${o.name}:${n}`), i)), ...(o.habilidades ?? []).map((n, i) => { const h = habilidad(n); h._id = id(`${o.name}:${n}`); h.system = { ...h.system, espacio: i + 1 }; return dentro(h, 50 + i); })] };
}
export function compendios() {
  const pantalla = doc("journal", { name: "Pantalla del Lector", folder: null, sort: 0 }, "pantalla");
  pantalla.pages = PANTALLA.map(([name, l], i) => { const _id = id(`pantalla:${name}`); return { _id, _key: `!journal.pages!${pantalla._id}.${_id}`, name, type: "text", title: { show: true, level: 1 }, text: { format: 1, content: `<ul>${l.map(([t, n]) => `<li>${t} <em>(${n})</em></li>`).join("")}</ul>` }, sort: i * 100, ownership: { default: -1 }, flags: {} }; });
  return { habilidades: HABILIDADES.map(h => habilidad(h[0])), fragmentos: FRAGMENTOS.map(([name, libro, pag, clase, poderes, efectos]) => item(name, "fragmento", { descripcion: "", clase, pagina: `${libro}, ${pag}`, activo: false, gastado: false, poderes, efectos }, undefined, /Anillo/.test(name) ? "power-ring" : /Manzana/.test(name) ? "crystal-ball" : clase === "reliquia" ? "andromeda-chain" : "gems")), ejemplos: EJEMPLOS.map(actor), pantalla: [pantalla] };
}
