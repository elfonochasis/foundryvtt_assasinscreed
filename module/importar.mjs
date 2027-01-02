/**
 * Lee el PDF de quien dirige, en su propio navegador, y crea en SU mundo los testigos y las secuencias de sus manuales.
 * El sistema no reparte nada de ese contenido: aquí solo está dónde mirar y cómo es la maquetación.
 */
import { CARAS, ID } from "./config.mjs";
import { avisar, boton, dialogo, t } from "./util.mjs";

/** Libros reconocidos por su número de páginas: cartas [desde, hasta] y secuencias [desde, hasta], en páginas del PDF. */
export const LIBROS = {
  210: { clave: "animus", testigos: [201, 204], secuencias: [153, 170], dados: 97 },
  146: { clave: "legado", testigos: null, secuencias: [24, 146] },
  202: { clave: "forja", testigos: [175, 198], secuencias: [20, 163] }
};
const MARCOS = [["monarquia", /MONARQU/], ["grecia", /GRECIA/], ["segundaguerra", /SEGUNDA GUERRA/], ["vikinga", /VIKING/], ["egipto", /EGIPTO/], ["bagdad", /BAGDAD/], ["levante", /LEVANTE/], ["renacimiento", /RENACIMIENTO/], ["ming", /MING/], ["pirateria", /PIRATER/], ["independencia", /INDEPENDENCIA|AMERICANA/], ["revolucion", /FRANCESA/], ["industrial", /INDUSTRIAL/], ["granguerra", /PRIMERA GUERRA/]];
const sin = s => s.normalize("NFD").replace(/[\u0300-\u0302\u0304-\u036f]/g, "").toUpperCase();
export const marcoDe = s => MARCOS.find(([, r]) => r.test(sin(s)))?.[0] ?? "";
const limpio = s => s.replace(/\s+/g, " ").replace(/\u200b|\ufeff/g, "").trim();
/** Los rasgos van en mayúsculas y alguno trae la última letra repetida por la maquetación. */
const palabra = s => { s = limpio(s).replace(/^E(?=E[SRD])/, "").replace(/([AO]) ?\1$/, "$1"); return s.charAt(0) + s.slice(1).toLowerCase(); };
const titulo = s => limpio(s).toLowerCase().replace(/(^|[\s“«(-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()).replace(/ (De|Del|La|El|Ibn|Al|Y)(?= )/g, x => x.toLowerCase());

/** Piezas de texto de una página, con y contada desde arriba. */
export const piezas = (contenido, alto) => contenido.items.filter(i => i.str.trim()).map(i => ({ s: i.str, x: i.transform[4], y: alto - i.transform[5], h: Math.hypot(i.transform[0], i.transform[1]), rot: Math.abs(i.transform[1]) > 1, w: i.width ?? 0 }));

/** Cartas de testigo de una página. Cada una se sitúa por su rótulo de inventario. */
export function cartas(l, heredado = "") {
  const cab = l.find(p => p.h >= 14 && p.h < 17 && marcoDe(p.s)), epoca = cab ? marcoDe(cab.s) : heredado, r = [];
  for (const a of l.filter(p => p.s.trim() === "INVENTARIO")) {
    const x0 = a.x - 82, en = (x1, x2, y1, y2, f = () => true) => l.filter(p => !p.rot && p.x >= x0 + x1 && p.x < x0 + x2 && p.y >= a.y + y1 && p.y < a.y + y2 && f(p)).sort((p, q) => Math.abs(p.y - q.y) > 3 ? p.y - q.y : p.x - q.x), une = z => limpio(z.map(p => p.s).join(" "));
    const nombre = une(en(-2, 130, -85, -38, p => p.h > 10)); if (!nombre) continue;
    const filas = []; for (const p of en(50, 185, 8, 104, p => p.h < 12)) { const u = filas.at(-1); if (u && Math.abs(u.y - p.y) < 4) u.s += ` ${p.s}`; else filas.push({ y: p.y, s: p.s }); }
    const pie = en(-2, 185, 106, 120), rasgos = []; for (const p of pie) { const u = rasgos.at(-1); if (u && p.x - u.fin < 6) { u.s += ` ${p.s}`; u.fin = p.x + p.w; } else rasgos.push({ s: p.s, fin: p.x + p.w }); }
    r.push({ nombre: titulo(nombre), cita: une(en(-6, 130, -38, -12, p => p.h < 10)).replace(/^[“"]|[”"]\.?$/g, "").replace(/[”"]\.$/, ""), enfoques: en(-4, 16, 2, 106, p => p.h > 16).map(p => Number(p.s)), objetos: filas.map(f => limpio(f.s)), rasgos: rasgos.map(z => palabra(z.s)), desventaja: palabra(une(en(-2, 185, 122, 136))), idiomas: une(en(-2, 185, 138, 152)), epoca, x: x0, y: a.y });
  }
  return { epoca, r };
}

/** Renglones de una página, sin los rótulos de la ilustración ni el pie. */
function renglones(l) { const r = []; for (const p of l.filter(p => !p.rot && p.y > 60 && p.y < 632).sort((a, b) => Math.abs(a.y - b.y) > 3 ? a.y - b.y : a.x - b.x)) { const u = r.at(-1); if (u && Math.abs(u.y - p.y) <= 3) { u.s += (p.x - u.fin > 1 && !/^[.,;:)]/.test(p.s) ? " " : "") + p.s; u.fin = p.x + p.w; u.max = Math.max(u.max, p.h); } else r.push({ x: p.x, y: p.y, s: p.s, fin: p.x + p.w, max: p.h }); } return r.map(z => ({ ...z, s: limpio(z.s) })); }
const TIPO = /\((MENOR|GRAVE|MENORES|GRAVES)\)/i;
/** Secuencias completas a partir de los renglones de varias páginas. */
export function secuencias(paginas) {
  const todas = []; let q = null, obj = null, zona = "", fila = null, intro = "";
  const junta = (o, k, s) => { o[k] = o[k] ? (/-$/.test(o[k]) ? o[k].slice(0, -1) + s : `${o[k]} ${s}`) : s; };
  for (const l of paginas) for (const r of renglones(l)) {
    const s = r.s, M = s === s.toUpperCase() && /\p{L}/u.test(s);
    if (/^SECUENCIA (ACTUAL|DE SIMULACI[ÓO]N)\b/.test(s) && r.max >= 15) { q = { name: s.replace(/^SECUENCIA (ACTUAL|DE SIMULACI[ÓO]N):?/, "").trim(), modo: /ACTUAL/.test(s.slice(0, 18)) ? "actual" : "simulacion", epoca: "", ubicacion: "", descripcion: "", objetivos: [], contratiempos: [], pnjs: "" }; todas.push(q); zona = "titulo"; obj = fila = null; continue; }
    if (!q) continue;
    if (zona === "titulo" && M && r.max >= 15) { junta(q, "name", s); continue; }
    if (/^⏩/.test(s) || (r.max >= 14 && M)) { const n = s.replace(/^⏩\s*/, ""); fila = null; zona = /OBJETIVOS/.test(n) ? "objetivos" : /CONTRATIEMPOS/.test(n) ? "contratiempos" : /PNJS/.test(n) ? "pnjs" : "nada"; if (zona === "nada") q = null; continue; }
    if (zona === "titulo" || zona === "datos") {
      zona = "datos"; const m = s.match(/^(Marco temporal|Ubicaci[óo]n|Nivel de sincron[íi]a|inicial|Descripci[óo]n)\b[^:]*:?\s*(.*)$/i);
      if (m) { const k = sin(m[1]); intro = k.startsWith("MARCO") ? "marco" : k.startsWith("UBIC") ? "ubicacion" : k.startsWith("DESC") ? "descripcion" : ""; if (intro === "marco") q.epoca = marcoDe(m[2]); else if (intro) junta(q, intro, m[2]); } else if (intro === "ubicacion" || intro === "descripcion") junta(q, intro, s); continue;
    }
    if (zona === "objetivos" || zona === "desafios" || zona === "debilidades" || zona === "especial") {
      const o = s.match(/^>\s*(\d+)\s*[-.–]?\s*(.+)$/); if (o && r.max > 11) { obj = { nombre: titulo1(o[2]), texto: "", desafios: [], debilidades: [] }; q.objetivos.push(obj); zona = "objetivos"; fila = { o: obj, k: "nombre", grande: true }; continue; }
      if (fila?.grande && r.max > 11 && M) { junta(obj, "nombre", s.toLowerCase()); continue; }
      if (/^DESAF[ÍI]OS$/.test(s)) { zona = "desafios"; fila = null; continue; } if (/^DEBILIDADES$/.test(s)) { zona = "debilidades"; fila = null; continue; }
      if (!obj) { junta(q, "descripcion", s); continue; } if (/^Especial:/.test(s)) { zona = "especial"; fila = null; }
      if (/^>/.test(s) && zona !== "objetivos") { const m = s.replace(/^>\s*/, "").match(/^(.+?\)?[.!?])\s+(.*)$/) ?? [null, s.replace(/^>\s*/, ""), ""]; const cabeza = m[1].replace(/\.$/, ""), L = zona === "debilidades" ? "debilidades" : "desafios"; fila = { o: { nombre: limpio(cabeza.replace(TIPO, "")), texto: m[2], grave: /grave/i.test(cabeza.match(TIPO)?.[1] ?? "") }, k: "texto" }; obj[L].push(fila.o); continue; }
      if (fila && !fila.grande) junta(fila.o, "texto", s); else junta(obj, "texto", s); continue;
    }
    if (zona === "contratiempos") { const m = s.match(TIPO); if (m && M) { fila = { o: { nombre: titulo1(s.replace(TIPO, "")), texto: "", grave: /grave/i.test(m[1]) } }; q.contratiempos.push(fila.o); } else if (fila) junta(fila.o, "texto", s); continue; }
    if (zona === "pnjs") junta(q, "pnjs", s);
  }
  return todas.filter(z => z.objetivos.length).map(z => ({ ...z, name: titulo1(z.name), objetivos: z.objetivos.map(o => ({ ...o, desafios: o.desafios.map(d => ({ ...d, ...cifras(d.texto) })) })) }));
}
const titulo1 = s => { s = titulo(s).replace(/ (Un|Una|Los|Las|En|A|Con|Por|Al|Se|Que|No|Entre|O|E)(?= )/g, x => x.toLowerCase()); const i = s.search(/\p{L}/u); return i < 0 ? s : s.slice(0, i) + s.charAt(i).toUpperCase() + s.slice(i + 1); };
/** Pruebas e incrementos que pide un desafío, si el texto los da con cifra. */
const cifras = s => ({ pruebas: Math.min(20, Number(s.match(/(\d+) pruebas de/i)?.[1] ?? 1)), incrementos: Math.min(6, /gratuito/i.test(s) ? 0 : Number(s.match(/(\d+) incremento/i)?.[1] ?? 0)) });

const P = s => (s ? `<p>${foundry.utils.escapeHTML(s)}</p>` : "");
const Archivos = () => foundry.applications.apps.FilePicker.implementation, slug = s => sin(s).toLowerCase().replace(/[^a-z0-9]+/g, "-");
const aBlob = c => new Promise(s => c.toBlob(s, "image/webp", .86));
async function carpeta(name, type = "Actor") { return game.folders.find(f => f.type === type && f.name === name) ?? Folder.implementation.create({ name, type }); }

/** Recorta el retrato de cada carta. La escala es la de la página dibujada. */
async function retratos(pag, lista, sube) {
  const e = 4, v = pag.getViewport({ scale: e }), c = Object.assign(document.createElement("canvas"), { width: v.width, height: v.height }); await pag.render({ canvasContext: c.getContext("2d"), viewport: v, intent: "print" }).promise;
  for (const w of lista) { const k = Object.assign(document.createElement("canvas"), { width: 240, height: 280 }); k.getContext("2d").drawImage(c, (w.x + 116) * e, (w.y - 88.5) * e, 54.5 * e, 63.6 * e, 0, 0, 240, 280); w.img = await sube(new File([await aBlob(k)], `${slug(w.nombre)}.webp`, { type: "image/webp" })); }
}
/** Las seis casillas del dado en la página 96 del Manual del Ánimus, en puntos: esquinas izquierdas, altura y lado. */
export const CASILLAS = { x: [105.77, 145.61, 185.35, 225.51, 265.11, 305.06], y: 161.26, lado: 19.84 };
/** Separa el símbolo blanco del color de su casilla. Cambia los píxeles por blanco con transparencia y devuelve el color, o null si ahí no hay una casilla. */
export function separar(px, n) {
  const i0 = 4 * (Math.round(n * .2) * n + Math.round(n * .12)), c = [px[i0], px[i0 + 1], px[i0 + 2]], d = c.map(v => 255 - v), m = d.reduce((a, v) => a + v * v, 0); let suma = 0;
  if (m < 9000) return null;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = 4 * (y * n + x), a = Math.min(x, n - 1 - x), b = Math.min(y, n - 1 - y); // las esquinas están cortadas: detrás se ve el papel
    const v = a + b < n * .17 || Math.min(a, b) < n * .015 ? 0 : Math.max(0, Math.min(1, d.reduce((s, q, k) => s + (px[i + k] - c[k]) * q, 0) / m));
    px[i] = px[i + 1] = px[i + 2] = 255; px[i + 3] = Math.round(v * 255); suma += v;
  }
  return suma > n * n * .08 && suma < n * n * .7 ? `rgb(${c})` : null;
}
/** Saca los símbolos del dado: cara para Dice So Nice, versión de chat y símbolo suelto. Devuelve la carpeta, o "" si la página no es la esperada. */
export async function simbolos(pag, sube) {
  const n = 192, e = n / CASILLAS.lado, v = pag.getViewport({ scale: e }), lienzo = l => Object.assign(document.createElement("canvas"), { width: l, height: l }), c = Object.assign(lienzo(1), { width: v.width, height: v.height }), L = [];
  await pag.render({ canvasContext: c.getContext("2d"), viewport: v, intent: "print" }).promise;
  for (const x of CASILLAS.x) {
    const s = lienzo(n), g = s.getContext("2d"); g.drawImage(c, x * e, CASILLAS.y * e, n, n, 0, 0, n, n);
    const px = g.getImageData(0, 0, n, n), color = separar(px.data, n); if (!color) return ""; g.putImageData(px, 0, 0);
    const pinta = (l, hueco) => { const k = lienzo(l), q = k.getContext("2d"); q.fillStyle = color; q.fillRect(0, 0, l, l); q.drawImage(s, hueco, hueco, l - 2 * hueco, l - 2 * hueco); return k; };
    L.push({ "": pinta(256, 30), "-chat": pinta(96, 4), "-simbolo": s });
  }
  let ruta = ""; for (const [i, o] of L.entries()) for (const [suf, k] of Object.entries(o)) { ruta = await sube(new File([await aBlob(k)], `${CARAS[i + 1]}${suf}.webp`, { type: "image/webp" })); if (!ruta) return ""; }
  return ruta.slice(0, ruta.lastIndexOf("/"));
}
export async function importar() {
  if (!game.user.isGM) return;
  const r = await dialogo(t("Importar.titulo"), `<div class="ac-campos"><p>${t("Importar.texto")}</p><label>${t("Importar.archivo")}<input type="file" name="pdf" accept="application/pdf" multiple></label><label class="ac-si"><input type="checkbox" name="w" checked> ${t("Importar.testigos")}</label><label class="ac-si"><input type="checkbox" name="i" checked> ${t("Importar.retratos")}</label><label class="ac-si"><input type="checkbox" name="s" checked> ${t("Importar.secuencias")}</label><label class="ac-si"><input type="checkbox" name="d" checked> ${t("Importar.dados")}</label></div>`, [boton("ok", "Importar.boton", "fa-file-import", f => ({ pdf: [...f.elements.pdf.files], w: f.elements.w.checked, i: f.elements.i.checked, s: f.elements.s.checked, d: f.elements.d.checked }), { default: true })], { icon: "fa-solid fa-file-import", width: 520 });
  if (!r?.pdf?.length) return; const lib = await import("../lib/pdfjs/pdf.min.mjs"); lib.GlobalWorkerOptions.workerSrc = new URL("../lib/pdfjs/pdf.worker.min.mjs", import.meta.url).href;
  const DIR = `${ID}-manual`; for (const c of [(r.i || r.d) && DIR, r.d && `${DIR}/dados`]) if (c) await Archivos().createDirectory("data", c).catch(() => { /* ya existe */ });
  const sube = async (f, dir = DIR) => (await Archivos().upload("data", dir, f, {}, { notify: false }))?.path ?? null, aviso = ui.notifications.info(t("Importar.leyendo"), { progress: true }); let nw = 0, ns = 0, dados = false;
  try {
    for (const archivo of r.pdf) {
      const url = URL.createObjectURL(archivo), tarea = lib.getDocument({ url, verbosity: 0 });
      try {
        const pdf = await tarea.promise, libro = LIBROS[pdf.numPages]; if (!libro) { avisar("Importar.noEs", { n: archivo.name }); continue; }
        const lee = async n => { const p = await pdf.getPage(n); return { p, l: piezas(await p.getTextContent(), p.view[3]) }; };
        if (r.d && libro.dados) { const p = await pdf.getPage(libro.dados), c = await simbolos(p, f => sube(f, `${DIR}/dados`)); p.cleanup(); if (c) { await game.settings.set(ID, "carpetaDados", c); dados = true; } else avisar("Importar.sinDados"); }
        if (r.w && libro.testigos) { let epoca = ""; const [a, b] = libro.testigos; for (let n = a; n <= b; n++) { const { p, l } = await lee(n), c = cartas(l, epoca); epoca = c.epoca; const nuevos = c.r.filter(w => !game.actors.some(x => x.type === "testigo" && x.name === w.nombre)); if (r.i && nuevos.length) await retratos(p, nuevos, sube); for (const w of nuevos) { await crearTestigo(w, `${t(`Libro.${libro.clave}`)}, ${n - 1}`); nw++; } p.cleanup(); aviso.update({ pct: .5 * (n - a + 1) / (b - a + 1), message: archivo.name }); } }
        if (r.s) { const [a, b] = libro.secuencias, L = []; for (let n = a; n <= b; n++) { L.push((await lee(n)).l); aviso.update({ pct: .5 + .5 * (n - a + 1) / (b - a + 1), message: archivo.name }); } for (const s of secuencias(L)) if (!game.actors.some(x => x.type === "secuencia" && x.name === s.name)) { await crearSecuencia(s, t(`Libro.${libro.clave}`)); ns++; } }
      } finally { await tarea.destroy(); URL.revokeObjectURL(url); }
    }
    ui.notifications.info(t("Importar.listo", { w: nw, s: ns }));
    if (dados && game.settings.get(ID, "simbolosManual")) { // los dados 3D se preparan al arrancar
      const S = foundry.applications.settings?.SettingsConfig; if (S?.reloadConfirm) S.reloadConfirm({ world: true }); else ui.notifications.info(t("Importar.recarga"), { permanent: true });
    }
  } catch (e) { console.error(`${ID} |`, e); ui.notifications.error(t("Importar.error", { e: e.message })); } finally { ui.notifications.remove?.(aviso); }
}
export const datosTestigo = w => ({ name: w.nombre, type: "testigo", ...(w.img ? { img: w.img } : {}), prototypeToken: { name: w.nombre, actorLink: true, ...(w.img ? { texture: { src: w.img } } : {}) }, ownership: { default: 1 }, system: { cita: w.cita, epoca: w.epoca || "monarquia", idiomas: w.idiomas, desventaja: w.desventaja, rasgos: [w.rasgos[0] ?? "", w.rasgos[1] ?? ""], origen: w.origen ?? "", enfoques: Object.fromEntries(["accion", "sigilo", "ingenio", "social"].map((k, i) => [k, { valor: w.enfoques[i] ?? 3 }])) }, items: w.objetos.slice(0, 6).map((n, i) => ({ name: n, type: "objeto", sort: i * 10, system: { caracteristico: i < 2 } })) });
async function crearTestigo(w, origen) { const f = await carpeta(t(`Epocas.${w.epoca || "monarquia"}`)); return Actor.implementation.create({ ...datosTestigo({ ...w, origen }), folder: f.id }); }
async function crearSecuencia(s, libro) { const f = await carpeta(t("Importar.carpeta", { l: libro })); return Actor.implementation.create({ name: s.name, type: "secuencia", folder: f.id, ownership: { default: 0 }, system: { modo: s.modo, epoca: s.epoca || (s.modo === "actual" ? "actual" : "monarquia"), ubicacion: s.ubicacion, descripcion: P(s.descripcion), objetivos: s.objetivos, contratiempos: s.contratiempos, notas: P(s.pnjs) } }); }
