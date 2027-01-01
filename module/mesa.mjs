/** Secuencias: empezar, escenas, objetivos y cierre. Solo lo usa quien dirige. */
import { ENFOQUES, ID, PASOS, icono, lamina } from "./config.mjs";
import { disponibles, sincroniaInicial } from "./reglas.mjs";
import { ajuste, avisar, boton, confirmar, descendientes, dialogo, dotacion, esc, plural, secuencia, t, tarjeta } from "./util.mjs";
import { enCola, unaVezCada } from "./uno-a-uno.mjs";
import { pedirPrueba } from "./pruebas.mjs";

const anuncio = (titulo, texto, x = {}) => tarjeta("chat-nota", { titulo, texto, ...x });
const objetivosDe = q => q.system.toObject().objetivos;

/** Empieza una secuencia y coloca a la dotación en su nivel de partida (110, 116, 118). */
export async function empezar(q, { continuar = null } = {}) {
  if (!game.user.isGM || q?.type !== "secuencia") return;
  const otra = secuencia(); if (otra && otra !== q && !await confirmar(t("Secuencia.cambiar"), t("Secuencia.cambiarTexto", { n: esc(otra.name) }))) return; if (otra && otra !== q) await terminar(otra, { preguntar: false });
  const sim = q.system.modo === "simulacion", lista = sim ? descendientes().map(a => a.testigoActivo).filter(Boolean) : descendientes();
  if (continuar === null) { const r = await dialogo(t("Secuencia.empezar"), `<p>${t(sim ? "Secuencia.sim" : "Secuencia.act", { n: PASOS[q.system.sincronia - 1] ?? 0 })}</p>${sim && lista.length < descendientes().length ? `<p class="ac-ojo">${t("Secuencia.sinTestigo", { l: descendientes().filter(a => !a.testigoActivo).map(a => esc(a.name)).join(", ") })}</p>` : ""}<label class="ac-si"><input type="checkbox" name="c"> ${t("Secuencia.continuar")}</label>`, [boton("ok", "Secuencia.empezar", "fa-play", f => ({ c: f.elements.c.checked }), { default: true })]); if (!r || r === "ok") return; continuar = r.c; }
  await q.update({ "system.iniciada": true, "system.escena": 1 }); await game.settings.set(ID, "secuencia", q.id);
  for (const a of new Set(lista)) await a.empezar({ nivel: sim ? sincroniaInicial(q.system.objetivos.length) : a.system.exp, continuar });
  await anuncio(q.name, [q.system.ubicacion, q.system.fecha].filter(Boolean).join(" · "), { epoca: lamina(sim ? q.system.epoca : "actual"), sub: t(`Modo.${q.system.modo}`), pie: sim ? t("Secuencia.parte", { p: PASOS[q.system.sincronia - 1] ?? 0 }) : "" });
}
export async function terminar(q = secuencia(), { preguntar = true } = {}) {
  if (!game.user.isGM || !q) return; if (preguntar && !await confirmar(t("Secuencia.terminar"), t("Secuencia.terminarTexto"))) return;
  const d = dotacion(); for (const a of d) { await a.nuevaEscena(); await a.terminar(); }
  await q.update({ "system.iniciada": false, "system.modificadores": [], "system.reaccionSiempre": false }); await game.settings.set(ID, "secuencia", ""); await anuncio(t("Secuencia.fin"), q.name);
}
/** Nueva escena: vuelven los desincronizados y se apagan los Fragmentos (101, 117, 174). */
export async function escena(q = secuencia()) {
  if (!q) return avisar("Aviso.sinSecuencia"); for (const a of dotacion()) await a.nuevaEscena();
  await q.update({ "system.escena": q.system.escena + 1, "system.modificadores": q.system.toObject().modificadores.filter(m => !m.escena) }); await anuncio(t("Escena.titulo", { n: q.system.escena }), q.name);
}
/** Objetivo clave logrado o fallado, con su efecto en toda la dotación (110, 117, 150). */
export const objetivo = (q, i, estado) => enCola("mesa", async () => {
  const l = objetivosDe(q), o = l[i]; if (!o || o.estado === estado) return;
  const antes = o.estado; o.estado = estado; if (estado === "logrado") o.visible = true; await q.update({ "system.objetivos": l }); if (!q.system.iniciada || antes !== "pendiente" || estado === "pendiente") return;
  const d = dotacion(), sim = q.system.modo === "simulacion"; if (estado === "logrado") { for (const a of d) await a.avanzar(); await anuncio(o.nombre || t("Objetivo.uno"), t(sim ? "Objetivo.logradoSim" : "Objetivo.logrado"), { sub: t("Objetivo.hecho"), pagina: 150 }); }
  else if (sim) for (const a of d) await a.desincronizarNivel(); if (estado === "fallado") await anuncio(o.nombre || t("Objetivo.uno"), t(sim ? "Objetivo.falladoSim" : "Objetivo.fallado"), { rojo: true, sub: t("Objetivo.perdido"), pagina: 150 });
});
export async function contratiempo(q, i) {
  const l = q.system.toObject().contratiempos, c = l[i]; if (!c) return; c.veces++; await q.update({ "system.contratiempos": l });
  await anuncio(c.nombre, c.texto, { rojo: true, sub: t(`Contratiempo.${c.grave ? "grave" : "menor"}`) });
}
/** Un modificador que dura lo que queda de secuencia o de escena. */
export async function modificador(q = secuencia()) {
  if (!q) return avisar("Aviso.sinSecuencia"); const gente = dotacion();
  const r = await dialogo(t("Mod.titulo"), `<div class="ac-campos"><label>${t("Mod.nombre")}<input type="text" name="nombre" autofocus></label><label>${t("Mod.n")}<input type="number" name="n" value="1" min="-6" max="6"></label><small>${t("Mod.pista")}</small>
    <fieldset><legend>${t("Mod.enfoques")}</legend>${ENFOQUES.map(k => `<label class="ac-si"><input type="checkbox" name="e" value="${k}"> ${t(`Enfoque.${k}`)}</label>`).join("")}</fieldset><label>${t("Mod.para")}<select name="para"><option value="">${t("Mod.todos")}</option>${gente.map(a => `<option value="${a.uuid}">${esc(a.name)}</option>`).join("")}</select></label>
    <label class="ac-si"><input type="checkbox" name="solo"> ${t("Mod.solo")}</label><label class="ac-si"><input type="checkbox" name="escena"> ${t("Mod.escena")}</label></div>`, [boton("ok", "Anadir", "fa-plus", f => ({ nombre: f.elements.nombre.value, n: Math.max(-6, Math.min(6, Math.trunc(Number(f.elements.n.value) || 0))), enfoques: [...f.querySelectorAll("[name=e]:checked")].map(x => x.value), solo: f.elements.solo.checked ? "reaccion" : "", para: f.elements.para.value, escena: f.elements.escena.checked }), { default: true })]);
  if (r?.n) await q.update({ "system.modificadores": [...q.system.toObject().modificadores, r] });
}
export async function curar(a) {
  const d = ENFOQUES.filter(k => a.system.enfoques[k].danado); if (!d.length && !a.impedido) return avisar("Aviso.ileso");
  const r = await dialogo(t("Curar.titulo", { n: a.name }), `<p>${t("Curar.texto")}</p>${d.map(k => `<label class="ac-si"><input type="checkbox" name="k" value="${k}" checked> ${t(`Enfoque.${k}`)}</label>`).join("")}`, [boton("ok", "Curar.boton", "fa-heart-pulse", f => [...f.querySelectorAll("[name=k]:checked")].map(x => x.value), { default: true })]);
  if (Array.isArray(r)) await a.sanar(r);
}
/** Hito: un nivel de EXP para todos los descendientes (119, 148). */
export async function hito() { if (!await confirmar(t("Hito.titulo"), t("Hito.texto"))) return; const l = descendientes().filter(a => a.system.exp < 6); for (const a of l) await a.setFlag(ID, "hitos", (a.getFlag(ID, "hitos") ?? 0) + 1); await anuncio(t("Hito.titulo"), plural("Hito.aviso", l.length), { pagina: 119 }); }

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;
export class Panel extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: `${ID}-panel`, classes: [ID, "ac-panel"], window: { title: "AC.Panel.titulo", icon: "fa-solid fa-dna", resizable: true }, position: { width: 620, height: 820 },
    actions: unaVezCada({
      acEmpezar(_e, el) { return empezar(game.actors.get(el.dataset.id)); }, acTerminar() { return terminar(); }, acEscena() { return escena(); }, acMod() { return modificador(); }, acHito() { return hito(); },
      acQuitaMod(_e, el) { const q = secuencia(); return q.update({ "system.modificadores": q.system.toObject().modificadores.filter((_, i) => i !== Number(el.dataset.i)) }); },
      acLogrado(_e, el) { return objetivo(secuencia(), Number(el.dataset.i), "logrado"); }, acFallado(_e, el) { return objetivo(secuencia(), Number(el.dataset.i), "fallado"); }, acPendiente(_e, el) { return objetivo(secuencia(), Number(el.dataset.i), "pendiente"); },
      acContra(_e, el) { return contratiempo(secuencia(), Number(el.dataset.i)); }, acReaccionSiempre() { const q = secuencia(); return q.update({ "system.reaccionSiempre": !q.system.reaccionSiempre }); },
      acPedir(_e, el) { const f = this.element.querySelector(".ac-pedir"); return pedirPrueba({ enfoque: el.dataset.k, reaccion: !el.dataset.k, incrementos: Math.max(0, Number(f.querySelector("[name=inc]").value) || 0), motivo: f.querySelector("[name=motivo]").value }); },
      async acCurar(_e, el) { return curar(await fromUuid(el.dataset.uuid)); }, async acDesinc(_e, el) { return (await fromUuid(el.dataset.uuid)).desincronizar(); }, async acDado(_e, el) { return (await fromUuid(el.dataset.uuid)).recuperarDado(); }, async acSube(_e, el) { return (await fromUuid(el.dataset.uuid)).avanzar(); },
      async acAbrir(_e, el) { (await fromUuid(el.dataset.uuid))?.sheet.render({ force: true }); }, async acNueva() { const a = await ACrear("secuencia"); return a?.sheet.render({ force: true }); }, acImportar() { return import("./importar.mjs").then(m => m.importar()); }
    })
  };
  static PARTS = { cuerpo: { template: `systems/${ID}/templates/panel.hbs`, scrollable: [""] } };
  async _prepareContext() {
    const q = secuencia(), sim = q?.system.modo === "simulacion";
    return {
      q, sim, lamina: lamina(q ? (sim ? q.system.epoca : "actual") : "actual"), modo: q ? t(`Modo.${q.system.modo}`) : "", lista: game.actors.filter(a => a.type === "secuencia" && a !== q).map(a => ({ id: a.id, uuid: a.uuid, name: a.name, modo: t(`Modo.${a.system.modo}`), n: plural("Objetivo.cuenta", a.system.objetivos.length) })),
      objetivos: q?.system.objetivos.map((o, i) => ({ ...o, i, abierto: o.estado === "pendiente", estadoN: t(`Objetivo.${o.estado}N`) })), contratiempos: q?.system.contratiempos.map((c, i) => ({ ...c, i, g: t(`Contratiempo.${c.grave ? "grave" : "menor"}`) })),
      mods: q?.system.modificadores.map((m, i) => ({ i, n: m.nombre || t("Modificador"), v: m.n > 0 ? `+${m.n}` : `−${-m.n}`, d: [m.enfoques.map(k => t(`Enfoque.${k}`)).join(", ") || t("Efecto.todas"), m.solo ? t("Reaccion") : "", m.para ? fromUuidSync(m.para)?.name : ""].filter(Boolean).join(" · ") })),
      enfoques: ENFOQUES.map(k => ({ k, n: t(`Enfoque.${k}`), img: icono(k) })), reaccionSiempre: q?.system.reaccionSiempre,
      gente: descendientes().map(d => { const a = sim ? d.testigoActivo : d; return { d, a, img: a?.img, uuid: a?.uuid, en: a ? ENFOQUES.map(k => ({ k, v: a.system.enfoques[k].valor, x: a.system.enfoques[k].danado, img: icono(k), n: t(`Enfoque.${k}`) })) : [], p: a ? PASOS[a.system.pista.nivel - 1] ?? 0 : 0, dados: a ? disponibles(a.system.pista) : 0, fuera: a?.impedido, testigo: a?.type === "testigo" }; })
    };
  }
  _onRender(c, o) { super._onRender?.(c, o); }
}
const ACrear = type => Actor.implementation.create({ name: t(`Nuevo.${type}`), type });
let panel; export function abrirPanel() { if (!game.user.isGM) return; panel ??= new Panel(); panel.render({ force: true }); }
export const refrescar = foundry.utils.debounce(() => { if (panel?.rendered) panel.render(); }, 60);
