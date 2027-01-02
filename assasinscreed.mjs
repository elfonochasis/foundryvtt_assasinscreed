import { ID, CARAS, DADO, icono, rutaDados } from "./module/config.mjs";
import { configurarEstados } from "./module/compat.mjs";
import { ACTORES, ITEMS } from "./module/datos.mjs";
import { ACActor, ACItem } from "./module/documentos.mjs";
import { HojaItem, HojaPersona, HojaPnj, HojaSecuencia } from "./module/hojas.mjs";
import { abrirPanel, refrescar } from "./module/mesa.mjs";
import { pedirPrueba, prepararMensaje, probar } from "./module/pruebas.mjs";
import { atender, avisar, miPersonaje, t } from "./module/util.mjs";
import { importar } from "./module/importar.mjs";
import { registrarSoporte } from "./module/soporte.mjs";
import { registrarDados } from "./module/dados.mjs";

registrarSoporte({ id: ID, tipo: "system", titulo: "Assassin's Creed: El juego de rol", repo: "https://github.com/elfonochasis/foundryvtt_assasinscreed" });

/** El dado de enlaces (96), «/r 6da»: con sus símbolos para toda la mesa, sin tocar los d6 normales de cada cual. */
registrarDados({ id: ID, titulo: "Assassin's Creed", dados: [{ letra: DADO, nombre: "AC.Dado.nombre", ruta: rutaDados, caras: CARAS.slice(1), textos: "AC.Cara", color: { fondo: "#12262f", tinta: "#ffffff" } }] });

class MenuImportar extends foundry.applications.api.ApplicationV2 { async render() { importar(); return this; } }

Hooks.once("init", () => {
  game.assasinscreed = { probar: (k, o) => probar(miPersonaje(), k, o), tirar: async (uuid, k) => probar(await fromUuid(uuid), k, { rapido: !!globalThis.event?.shiftKey }), pedir: pedirPrueba, panel: abrirPanel, importar };
  CONFIG.Actor.documentClass = ACActor; CONFIG.Item.documentClass = ACItem;
  Object.assign(CONFIG.Actor.dataModels, ACTORES); Object.assign(CONFIG.Item.dataModels, ITEMS);
  const barras = { bar: ["danos", "adicionales"], value: [] }; CONFIG.Actor.trackableAttributes = { descendiente: barras, testigo: barras };
  CONFIG.Combat.initiative = { formula: "0", decimals: 0 }; // El juego no tiene iniciativa: manda la ficción.
  CONFIG.queries[`${ID}.orden`] = atender;
  configurarEstados([["impedido", "sword-wound"], ["desincronizado", "broken-pottery"], ["oculto", "domino-mask"]].map(([id, i]) => ({ id, name: `AC.Estado.${id}`, img: icono(i) })));
  Object.assign(CONFIG.specialStatusEffects, { DEFEATED: "impedido", INVISIBLE: "oculto" });

  const { DocumentSheetConfig } = foundry.applications.apps, hoja = (D, C, types, label) => DocumentSheetConfig.registerSheet(D, ID, C, { types, makeDefault: true, label });
  hoja(Actor, HojaPersona, ["descendiente", "testigo"], "AC.Hoja.persona"); hoja(Actor, HojaPnj, ["pnj"], "AC.Hoja.pnj"); hoja(Actor, HojaSecuencia, ["secuencia"], "AC.Hoja.secuencia"); hoja(Item, HojaItem, Object.keys(ITEMS), "AC.Hoja.item");

  game.settings.register(ID, "secuencia", { scope: "world", config: false, type: String, default: "", onChange: () => { refrescar(); for (const a of game.actors) if (a.persona && a.sheet?.rendered) a.sheet.render(); } });
  for (const [k, d] of [["compensar", true], ["cerrarSolo", true], ["unFragmento", true]]) game.settings.register(ID, k, { scope: "world", config: true, name: `AC.Ajuste.${k}`, hint: `AC.Ajuste.${k}Pista`, type: Boolean, default: d });
  game.settings.register(ID, "carpetaDados", { scope: "world", config: false, type: String, default: "" });
  game.settings.register(ID, "simbolosManual", { scope: "world", config: true, requiresReload: true, name: "AC.Ajuste.simbolosManual", hint: "AC.Ajuste.simbolosManualPista", type: Boolean, default: true });
  game.settings.registerMenu(ID, "importar", { name: "AC.Importar.menu", label: "AC.Importar.boton", hint: "AC.Importar.pista", icon: "fa-solid fa-file-import", type: MenuImportar, restricted: true });
  const tecla = (k, key, f, x = {}) => game.keybindings.register(ID, k, { name: `AC.Tecla.${k}`, editable: [{ key, modifiers: ["Shift"] }], onDown: () => { f(); return true; }, ...x });
  tecla("hoja", "KeyH", () => miPersonaje()?.sheet.render({ force: true }) ?? avisar("Aviso.sinPersonaje")); tecla("reaccion", "KeyR", () => probar(miPersonaje(), "", { reaccion: true })); tecla("panel", "KeyA", abrirPanel, { restricted: true });
  Handlebars.registerHelper({ acT: (k, o) => t(k, Object.keys(o.hash).length ? o.hash : undefined), acRuta: (...a) => a.slice(0, -1).join("") });
});
Hooks.on("renderChatMessageHTML", prepararMensaje);
for (const h of ["updateActor", "createActor", "deleteActor"]) Hooks.on(h, refrescar);
/** La hoja del descendiente enseña a sus antepasados y a su testigo: se repinta cuando cambian. */
Hooks.on("updateActor", a => { if (a.type === "testigo") for (const d of game.actors) if (d.type === "descendiente" && d.sheet?.rendered && (d.system.testigo === a.uuid || d.system.antepasados.includes(a.uuid))) d.sheet.render(); });
Hooks.on("hotbarDrop", (_b, d, hueco) => {
  if (d.type !== "ACPrueba") return; const a = fromUuidSync(d.uuid); if (!a) return;
  (async () => { const command = `game.assasinscreed.tirar("${d.uuid}", "${d.k}");`, m = game.macros.find(m => m.command === command && m.isOwner) ?? await Macro.implementation.create({ name: `${t(`Enfoque.${d.k}`)} · ${a.name}`, img: icono(d.k), type: "script", command }); await game.user.assignHotbarMacro(m, hueco); })(); return false;
});
Hooks.on("getSceneControlButtons", c => { const h = c.tokens?.tools; if (h && game.user.isGM) h.acPanel = { name: "acPanel", title: "AC.Panel.titulo", icon: "fa-solid fa-dna", order: 90, button: true, visible: true, onChange: () => abrirPanel() }; });
