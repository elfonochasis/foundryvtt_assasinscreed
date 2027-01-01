/** Textos, avisos, diálogos, tarjetas y órdenes que solo puede cumplir quien dirige. */
import { ID, RUTA } from "./config.mjs";
import { aplicarModo } from "./compat.mjs";
import { enCola } from "./uno-a-uno.mjs";

export const t = (k, d) => (d ? game.i18n.format(`AC.${k}`, d) : game.i18n.localize(`AC.${k}`));
export const esc = s => foundry.utils.escapeHTML(String(s ?? ""));
export const avisar = (k, d) => { ui.notifications.warn(t(k, d)); return null; };
export const ajuste = k => game.settings.get(ID, k);
export const pintar = (p, d) => foundry.applications.handlebars.renderTemplate(`${RUTA}/templates/${p}.hbs`, d);
export const plural = (k, n, d = {}) => t(`${k}.${n === 1 ? "uno" : "varios"}`, { n, ...d });
export const boton = (action, label, icon, leer, x = {}) => ({ action, label: t(label), icon: `fa-solid ${icon}`, callback: leer ? (_e, b) => leer(b.form) : undefined, ...x });
export const dialogo = (title, content, buttons, x = {}) => foundry.applications.api.DialogV2.wait({ classes: [ID, "ac-dialogo"], window: { title, icon: x.icon ?? "fa-solid fa-dna" }, position: { width: x.width ?? 460 }, content, buttons, rejectClose: false, render: x.render });
export const confirmar = (title, texto) => foundry.applications.api.DialogV2.confirm({ classes: [ID, "ac-dialogo"], window: { title }, content: `<p>${texto}</p>`, rejectClose: false });

export async function tarjeta(plantilla, datos, { actor = null, rolls = [], susurro = null } = {}) {
  const m = { content: await pintar(plantilla, datos), speaker: actor ? ChatMessage.implementation.getSpeaker({ actor }) : { alias: t("Mesa") }, rolls, flags: { [ID]: { plantilla, datos } } };
  if (rolls.length) m.sound = CONFIG.sounds?.dice;
  if (susurro) m.whisper = susurro;
  return ChatMessage.implementation.create(susurro ? m : aplicarModo(m));
}
export const repintar = async (m, datos, x = {}) => m.update({ content: await pintar(m.flags[ID].plantilla, datos), [`flags.${ID}.datos`]: datos, ...x });
export const nota = (actor, titulo, texto, x = {}) => tarjeta("chat-nota", { titulo, texto, img: actor?.img, nombre: actor?.name, ...x }, { actor });

/* ---- Quién juega ---- */
export const descendientes = () => { const l = game.actors.filter(a => a.type === "descendiente"), c = l.filter(a => a.hasPlayerOwner); return c.length ? c : l; };
export const secuencia = () => { const a = game.actors.get(ajuste("secuencia")); return a?.type === "secuencia" && a.system.iniciada ? a : null; };
export const enSimulacion = () => secuencia()?.system.modo === "simulacion";
/** La dotación de ahora mismo: en una simulación, los testigos que ha cargado cada cual (21, 81). */
export function dotacion() {
  const d = descendientes(); if (!enSimulacion()) return d;
  return d.map(a => a.testigoActivo).filter((x, i, l) => x && l.indexOf(x) === i);
}
export function miPersonaje() {
  const d = canvas?.tokens?.controlled?.[0]?.actor; if (d && ["descendiente", "testigo"].includes(d.type)) return d;
  const a = game.user.character?.type ? game.user.character : game.actors.find(x => x.type === "descendiente" && x.isOwner && !game.user.isGM);
  return a?.type === "descendiente" && enSimulacion() ? a.testigoActivo ?? a : a ?? null;
}

/* ---- Órdenes al director activo ---- */
const ORDENES = {
  /** Un jugador carga un testigo del mundo: recibe permiso sobre él mientras lo interpreta. */
  async cargar({ uuid, testigo, papel }, user) {
    const a = await fromUuid(uuid), w = await fromUuid(testigo);
    if (a?.type !== "descendiente" || w?.type !== "testigo" || !["antepasado", "eco"].includes(papel) || !(user.isGM || a.testUserPermission(user, "OWNER"))) return false;
    if (descendientes().some(d => d !== a && d.system.testigo === testigo)) return false;
    const P = CONST.DOCUMENT_OWNERSHIP_LEVELS, own = { ...(w.ownership ?? {}) };
    for (const u of game.users) if (!u.isGM && a.testUserPermission(u, "OWNER")) own[u.id] = P.OWNER;
    await w.update({ ownership: own }); await a.update({ "system.testigo": testigo, "system.papel": papel }); return true;
  },
  async avanzar({ uuid }, user) { const a = await fromUuid(uuid); return a?.avanzar && (user.isGM || a.testUserPermission(user, "OWNER")) ? a.avanzar() : false; }
};
export const atender = (d, { user } = {}) => {
  const quien = user instanceof foundry.documents.User ? user : { isGM: false, id: "" }; // v13: sin remitente fiable
  return Object.hasOwn(ORDENES, d?.orden) ? enCola("mesa", () => ORDENES[d.orden](d, quien)) : false;
};
export async function pedir(orden, d = {}) {
  const dj = game.users.activeGM; if (!dj) { avisar("Aviso.sinDirector"); return false; }
  if (game.user === dj) return enCola("mesa", () => ORDENES[orden](d, game.user));
  try { return await dj.query(`${ID}.orden`, { orden, ...d }); } catch (e) { console.error(`${ID} |`, e); avisar("Aviso.sinRespuesta"); return false; }
}
