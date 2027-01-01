/** Creación guiada (73-80, 146-147) y subida de experiencia (118-120). */
import { ENFOQUES, EPOCAS, ID, PASOS, REPARTOS, icono } from "./config.mjs";
import { bajaDificultad } from "./reglas.mjs";
import { avisar, boton, dialogo, esc, nota, t } from "./util.mjs";
import { unaVez } from "./uno-a-uno.mjs";

/** ¿Es un reparto válido? Compara las cuatro cifras sin mirar el orden. */
export const repartoValido = (tipo, v) => REPARTOS[tipo].includes([...v].sort((a, b) => b - a).join(""));
const campo = (n, label, valor = "", x = "") => `<label>${label}<input type="text" name="${n}" value="${esc(valor)}" ${x}></label>`;

export const crear = a => unaVez(`crear.${a.uuid}`, async () => {
  if (!a?.persona || !a.isOwner) return; const s = a.system, tipo = a.type, eq = a.de("objeto").filter(i => !i.system.temporal);
  const r = await dialogo(t("Crear.titulo"), `<div class="ac-campos ac-crear"><p>${t(`Crear.${tipo}`)}</p>${campo("name", t("Nombre"), a.name)}${campo("identidad", t("Identidad"), s.identidad)}${campo("cita", t("Cita.nombre"), s.cita)}
    ${tipo === "testigo" ? `<label>${t("Epoca")}<select name="epoca">${EPOCAS.map(e => `<option value="${e}" ${e === s.epoca ? "selected" : ""}>${t(`Epocas.${e}`)}</option>`).join("")}</select></label>` : ""}
    <fieldset class="ac-reparto"><legend>${t("Crear.enfoques")}</legend>${ENFOQUES.map(k => `<label><img src="${icono(k)}" alt="" class="ac-chapa ${k}">${t(`Enfoque.${k}`)}<select name="${k}">${[3, 2, 1].map(n => `<option ${n === s.enfoques[k].valor ? "selected" : ""}>${n}</option>`).join("")}</select></label>`).join("")}<p class="ac-cuenta" role="status"></p></fieldset>
    <div class="ac-dos">${campo("r0", t("Rasgo", { n: 1 }), s.rasgos[0])}${campo("r1", t("Rasgo", { n: 2 }), s.rasgos[1])}</div>${campo("desventaja", t("Desventaja"), s.desventaja)}${campo("idiomas", t("Idiomas"), s.idiomas)}
    <fieldset><legend>${t("Inventario")}</legend>${Array.from({ length: 6 }, (_, i) => campo(`o${i}`, i < 2 ? t("Crear.caracteristico", { n: i + 1 }) : t("Crear.objeto", { n: i + 1 }), eq[i]?.name ?? "")).join("")}</fieldset>
    ${tipo === "descendiente" ? `<label>${t("Crear.exp")}<select name="exp">${[0, 1, 2, 3, 4, 5, 6].map(n => `<option value="${n}" ${n === s.exp ? "selected" : ""}>${n ? `${n} · ${PASOS[n - 1]} %` : t("Crear.novato")}</option>`).join("")}</select></label><small>${t("Crear.expPista")}</small>` : ""}</div>`, [
    boton("ok", "Crear.boton", "fa-check", f => Object.fromEntries([...f.elements].filter(e => e.name).map(e => [e.name, e.value])), { default: true })
  ], { width: 560, render: (_e, d) => {
    const raiz = d.element ?? d, f = raiz.querySelector("form") ?? raiz, p = raiz.querySelector(".ac-cuenta");
    const mira = () => { const v = ENFOQUES.map(k => Number(f.elements[k].value)), ok = repartoValido(tipo, v); p.textContent = t(ok ? "Crear.bien" : "Crear.mal", { l: REPARTOS[tipo].map(x => [...x].join("-")).join(t("O")) }); p.classList.toggle("mal", !ok); };
    f.addEventListener("change", mira); mira();
  } });
  if (!r || typeof r !== "object") return;
  const v = ENFOQUES.map(k => Number(r[k])), falta = [!repartoValido(tipo, v) && t("Crear.enfoques"), !(r.o0.trim() && r.o1.trim()) && t("Crear.faltaEquipo")].filter(Boolean);
  if (falta.length) { if (!game.user.isGM) return avisar("Crear.falta", { l: falta.join(", ") }); ui.notifications.info(t("Crear.faltaDJ", { l: falta.join(", ") })); }
  const exp = Number(r.exp ?? 0), cambio = { name: r.name.trim() || a.name, "prototypeToken.name": r.name.trim() || a.name, "system.identidad": r.identidad, "system.cita": r.cita, "system.rasgos": [r.r0, r.r1], "system.desventaja": r.desventaja, "system.idiomas": r.idiomas, ...(r.epoca ? { "system.epoca": r.epoca } : {}) };
  ENFOQUES.forEach((k, i) => { cambio[`system.enfoques.${k}.valor`] = v[i]; });
  if (tipo === "descendiente") Object.assign(cambio, { "system.exp": exp, "system.pista": { nivel: exp, gastados: Array(6).fill(false) } });
  await a.update(cambio);
  // Con experiencia inicial, cada dos niveles hay una bajada pendiente (79, 119).
  if (tipo === "descendiente") await a.setFlag(ID, "bajadas", Math.floor(exp / 2));
  const nuevos = [], ids = [];
  for (let i = 0; i < 6; i++) { const n = r[`o${i}`].trim(), o = eq[i]; if (o && !n) ids.push(o.id); else if (o) await o.update({ name: n, "system.caracteristico": i < 2 }); else if (n) nuevos.push({ name: n, type: "objeto", sort: i * 10, system: { caracteristico: i < 2 } }); }
  if (ids.length) await a.deleteEmbeddedDocuments("Item", ids); if (nuevos.length) await a.createEmbeddedDocuments("Item", nuevos);
});

/** Baja 1 la dificultad que elija, nunca por debajo de 1. */
export const bajarEnfoque = a => unaVez(`bajar.${a.uuid}`, async () => {
  const n = a.getFlag(ID, "bajadas") ?? 0, l = ENFOQUES.filter(k => a.system.enfoques[k].valor > 1); if (!n || !l.length) return;
  const r = await dialogo(t("Exp.bajar"), `<p>${t("Exp.bajarTexto")}</p>`, l.map((k, i) => ({ action: k, label: `${t(`Enfoque.${k}`)}: ${a.system.enfoques[k].valor} → ${a.system.enfoques[k].valor - 1}`, icon: "fa-solid fa-arrow-down", default: !i, callback: () => k })));
  if (l.includes(r)) { await a.update({ [`system.enfoques.${r}.valor`]: a.system.enfoques[r].valor - 1 }); await a.setFlag(ID, "bajadas", n - 1); }
});
export const subirExp = a => unaVez(`exp.${a.uuid}`, async () => {
  const s = a.system, n = s.exp + 1; if (n > 6) return avisar("Aviso.tope"); const op = { "": t("Exp.nada"), cita: t("Cita.nombre"), r0: `${t("Rasgo", { n: 1 })}: ${s.rasgos[0]}`, r1: `${t("Rasgo", { n: 2 })}: ${s.rasgos[1]}`, desventaja: `${t("Desventaja")}: ${s.desventaja}`, idiomas: t("Idiomas"), ...Object.fromEntries(a.de("objeto").filter(i => i.system.caracteristico).map(i => [i.id, `${t("Caracteristico")}: ${i.name}`])) };
  const r = await dialogo(t("Exp.titulo", { p: PASOS[n - 1] }), `<div class="ac-campos"><p>${t("Exp.texto")}</p><ul><li>${t("Exp.dado")}</li>${[1, 3, 5].includes(n) ? `<li>${t("Exp.habilidad")}</li>` : ""}${bajaDificultad(n) ? `<li>${t("Exp.dificultad")}</li>` : ""}${n === 6 ? `<li>${t("Exp.maestro")}</li>` : ""}</ul><label>${t("Exp.cambia")}<select name="q">${Object.entries(op).map(([k, x]) => `<option value="${k}">${esc(x)}</option>`).join("")}</select></label><label>${t("Exp.por")}<input type="text" name="v"></label></div>`, [boton("ok", "Exp.boton", "fa-angles-up", f => ({ q: f.elements.q.value, v: f.elements.v.value.trim() }), { default: true })]);
  if (!r || r === "ok" || a.system.exp + 1 !== n) return; const c = { "system.exp": n };
  // El nivel se nota ya: su dado queda disponible en la secuencia en curso si el sangrado iba por detrás.
  if (a.system.pista.nivel < n) { const g = [...a.system.pista.gastados]; for (let i = a.system.pista.nivel; i < n; i++) g[i] = false; c["system.pista"] = { nivel: n, gastados: g }; }
  if (r.q && r.v) { if (r.q === "r0" || r.q === "r1") { const l = [...a.system.rasgos]; l[Number(r.q[1])] = r.v; c["system.rasgos"] = l; } else if (["cita", "desventaja", "idiomas"].includes(r.q)) c[`system.${r.q}`] = r.v; else await a.items.get(r.q)?.update({ name: r.v }); }
  await a.update(c); if (bajaDificultad(n)) await a.setFlag(ID, "bajadas", (a.getFlag(ID, "bajadas") ?? 0) + 1); const h = a.getFlag(ID, "hitos") ?? 0; if (h) await a.setFlag(ID, "hitos", h - 1);
  await nota(a, t("Exp.titulo", { p: PASOS[n - 1] }), t(n === 6 ? "Exp.yaMaestro" : "Exp.hecho"), { pagina: 119 }); await bajarEnfoque(a);
});

/** Elige carta para un espacio. El mazo tiene dos copias de cada una (192). */
export async function elegirHabilidad(a, espacio) {
  const pack = game.packs.get(`${ID}.habilidades`), l = [...(pack ? await pack.getDocuments() : []), ...game.items.filter(i => i.type === "habilidad")].sort((x, y) => x.name.localeCompare(y.name, "es"));
  const puestas = {}; for (const x of game.actors) if (x.persona) for (const i of x.de("habilidad")) puestas[i.name] = (puestas[i.name] ?? 0) + 1;
  const { textoEfecto } = await import("./pruebas.mjs"), mias = a.de("habilidad").map(i => i.name);
  const r = await dialogo(t("Habilidad.elegir"), `<div class="ac-cartas">${l.map((i, n) => { const no = mias.includes(i.name) || (puestas[i.name] ?? 0) >= 2; return `<label class="ac-carta ${no ? "no" : ""}"><input type="radio" name="h" value="${n}" ${no ? "disabled" : ""}><b>${esc(i.name)}</b><span>${i.system.efectos.map(e => esc(textoEfecto(e))).join(". ")}${i.system.efectos.length ? "." : ""}${i.system.descripcion ? ` ${i.system.descripcion.replace(/<[^>]+>/g, "")}` : ""}</span></label>`; }).join("")}</div>`, [boton("ok", "Habilidad.cargar", "fa-check", f => f.elements.h.value ?? "", { default: true })], { width: 640 });
  const i = l[Number(r)]; if (r === "" || r === "ok" || r == null || !i) return; if (a.de("habilidad").some(x => x.system.espacio === espacio)) return avisar("Aviso.sinEspacio");
  const d = i.toObject(); delete d._id; d.system.espacio = espacio; await a.createEmbeddedDocuments("Item", [d]);
}
