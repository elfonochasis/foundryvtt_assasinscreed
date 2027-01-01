/** Hojas de personaje, PNJ, secuencia y cartas. */
import { ENFOQUES, EPOCAS, ESPACIOS, ID, PASOS, TIPOS_EFECTO, icono, lamina } from "./config.mjs";
import { espacioActivo } from "./reglas.mjs";
import { bajarEnfoque, crear, elegirHabilidad, subirExp } from "./creacion.mjs";
import { empezar, terminar } from "./mesa.mjs";
import { probar, textoEfecto } from "./pruebas.mjs";
import { avisar, boton, confirmar, dialogo, enSimulacion, esc, pedir, secuencia, t } from "./util.mjs";
import { enCola, unaVezCada } from "./uno-a-uno.mjs";
import { delFormulario } from "./guardado.mjs";

const { HandlebarsApplicationMixin } = foundry.applications.api, { ActorSheetV2, ItemSheetV2 } = foundry.applications.sheets;
const rico = (h, doc) => foundry.applications.ux.TextEditor.implementation.enrichHTML(h ?? "", { relativeTo: doc, secrets: doc.isOwner });
const itemDe = (h, el) => h.document.items.get(el.closest("[data-item-id]")?.dataset.itemId);
const epocas = () => Object.fromEntries(EPOCAS.map(e => [e, t(`Epocas.${e}`)]));
const parte = n => ({ cuerpo: { template: `systems/${ID}/templates/${n}.hbs`, scrollable: [""] } });
/** El nombre se encoge hasta caber; nunca se corta. */
export function encoger(n, min = 30) { if (!n) return; n.style.fontSize = ""; let p = parseFloat(getComputedStyle(n).fontSize); while (p > min && (n.scrollWidth > n.clientWidth + 1 || n.offsetHeight > p * 2.3)) n.style.fontSize = `${p -= 3}px`; }

/**
 * Hélice del nivel: dos hebras que se cruzan y un par de bases por paso. Se dibuja con los datos, no es una imagen.
 * y crece hacia abajo: se entra por el 25 % y se baja hasta el 100 %.
 */
export function helice(nivel, alto = 780, ancho = 150) {
  const paso = alto / 6, cx = ancho / 2, r = 44, x = (y, f) => cx + r * Math.sin(y / paso * Math.PI + f), hebra = f => { let d = ""; for (let y = 0; y <= alto; y += 6) d += `${y ? "L" : "M"}${x(y, f).toFixed(1)} ${y}`; return d; };
  const bases = []; for (let y = paso / 8; y < alto; y += paso / 8) { const a = x(y, 0), b = x(y, Math.PI); if (Math.abs(a - b) > 14) bases.push({ a: a.toFixed(1), b: b.toFixed(1), m: ((a + b) / 2).toFixed(1), y: y.toFixed(1), on: y < nivel * paso }); }
  return { alto, ancho, uno: hebra(0), dos: hebra(Math.PI), bases, corte: nivel * paso };
}

const Comun = Base => class extends HandlebarsApplicationMixin(Base) {
  /** Lo que el esquema rechazaría se ajusta o se queda como estaba: un solo valor malo no puede dejar la hoja sin guardar. */
  _processFormData(ev, form, fd) { return delFormulario(this, super._processFormData(ev, form, fd)); }
  static DEFAULT_OPTIONS = {
    classes: [ID, "ac-hoja"], window: { resizable: true }, form: { submitOnChange: true, closeOnSubmit: false },
    actions: {
      acEditar() { this.editando = !this.editando; this.render(); },
      acRetrato() { if (!this.isEditable) return; const FP = foundry.applications.apps.FilePicker.implementation; new FP({ type: "image", current: this.document.img, callback: p => this.document.update({ img: p, ...(this.document.documentName === "Actor" ? { "prototypeToken.texture.src": p } : {}) }) }).browse(); }
    }
  };
  editando = false;
  async _prepareContext(o) { const c = await super._prepareContext(o), d = this.document; return Object.assign(c, { doc: d, source: d._source, system: d.system, editable: this.isEditable, edit: this.editando && this.isEditable, leer: !(this.editando && this.isEditable), esDJ: game.user.isGM, epocas: epocas(), lamina: lamina(d.system.epoca), epocaN: d.system.epoca ? t(`Epocas.${d.system.epoca}`) : "", sinRetrato: d.img?.includes(`/${ID}/assets/iconos/`), descripcionRica: await rico(d.system.descripcion, d), notasRicas: await rico(d.system.notas, d) }); }
  _onRender(c, o) { super._onRender(c, o); const n = this.element.querySelector(".ac-nombre"); document.fonts?.ready.then(() => encoger(n)); encoger(n); }
  /** Listas del modelo: data-lista="ruta" y data-campo="0.nombre". */
  enlazarListas() {
    for (const x of this.element.querySelectorAll("[data-campo]")) x.addEventListener("change", ev => {
      ev.stopPropagation(); const r = x.closest("[data-lista]").dataset.lista;
      const v = x.type === "checkbox" && x.dataset.valor ? null : x.type === "checkbox" ? x.checked : x.type === "number" ? Math.min(Number(x.max || 99), Math.max(Number(x.min || 0), Math.trunc(Number(x.value) || 0))) : x.value;
      const marcada = x.checked;
      // En fila y leyendo dentro: dos cambios seguidos en la misma lista (o un cambio y un «añadir») no se pisan.
      return enCola(this.document.uuid, () => { const l = foundry.utils.getProperty(this.document.system.toObject(), r);
      if (v === null) { const a = foundry.utils.getProperty(l, x.dataset.campo) ?? []; foundry.utils.setProperty(l, x.dataset.campo, marcada ? [...new Set([...a, x.dataset.valor])] : a.filter(k => k !== x.dataset.valor)); } else { const p = x.dataset.campo.split("."), u = p.pop(); let d = l; for (const k of p) d = d[k]; if (p.length) d[u] = v; else l[u] = v; }
      return this.document.update({ [`system.${r}`]: l }); });
    });
  }
};
const lista = (h, ruta, f) => enCola(h.document.uuid, () => { const l = foundry.utils.getProperty(h.document.system.toObject(), ruta); return h.document.update({ [`system.${ruta}`]: f(l) }); });

/* ---------- Descendiente y testigo ---------- */
export class HojaPersona extends Comun(ActorSheetV2) {
  static DEFAULT_OPTIONS = {
    classes: ["ac-persona"], position: { width: 900, height: 940 }, window: { icon: "fa-solid fa-dna" },
    actions: unaVezCada({
      acProbar(ev, el) { return probar(this.document, el.dataset.k, { rapido: ev.shiftKey }); }, acReaccion(ev) { return probar(this.document, "", { reaccion: true, rapido: ev.shiftKey }); },
      acDano(_e, el) { const k = el.dataset.k; return this.document.update({ [`system.enfoques.${k}.danado`]: !this.document.system.enfoques[k].danado }); },
      acImpedido() { return this.document.poner("impedido", !this.document.impedido); },
      acDado(_e, el) { const i = Number(el.dataset.i), p = this.document.system.pista; if (i >= p.nivel) return; const g = [...p.gastados]; g[i] = !g[i]; return this.document.update({ "system.pista.gastados": g }); },
      async acNivel(_e, el) { const n = Number(el.dataset.n), p = this.document.system.pista, nivel = p.nivel === n ? n - 1 : n; return this.document.update({ "system.pista": { nivel, gastados: p.gastados.map((x, i) => x && i < nivel) } }); },
      async acCita(_e, el) { return this.document.usarCita(el.dataset.uuid ? await fromUuid(el.dataset.uuid) : undefined); }, async acDesventaja(_e, el) { return this.document.usarDesventaja(el.dataset.uuid ? await fromUuid(el.dataset.uuid) : undefined); },
      acAnadir(_e, el) { const type = el.dataset.tipo; return this.document.createEmbeddedDocuments("Item", [{ name: t(`Nuevo.${type}`), type, system: type === "objeto" ? { caracteristico: el.dataset.car === "1", temporal: el.dataset.temp === "1" } : {} }]).then(([i]) => i?.sheet.render({ force: true })); },
      acAbrir(_e, el) { return itemDe(this, el)?.sheet.render({ force: true }); }, async acBorrar(_e, el) { const i = itemDe(this, el); if (i && await confirmar(t("Borrar.titulo"), t("Borrar.texto", { n: esc(i.name) }))) return i.delete(); },
      acElegir(_e, el) { return elegirHabilidad(this.document, Number(el.dataset.n)); }, acActivar(_e, el) { return itemDe(this, el).activar(); }, acFragCura(_e, el) { return itemDe(this, el).curar(); },
      async acVer(_e, el) { return (await fromUuid(el.dataset.uuid))?.sheet.render({ force: true }); }, acQuitaAntepasado(_e, el) { return this.document.update({ "system.antepasados": this.document.system.antepasados.filter(u => u !== el.dataset.uuid) }); },
      acAnimus() { return entrar(this.document); }, acSalir() { return this.document.update({ "system.testigo": "" }); }, acCrear() { return crear(this.document); }, acExp() { return subirExp(this.document); }, acBajar() { return bajarEnfoque(this.document); }
    })
  };
  static PARTS = parte("persona");
  _onRender(c, o) {
    super._onRender(c, o); this.enlazarListas();
    for (const x of this.element.querySelectorAll("[data-arrastra]")) x.addEventListener("dragstart", ev => { ev.stopPropagation(); ev.dataTransfer.setData("text/plain", JSON.stringify({ type: "ACPrueba", uuid: this.document.uuid, k: x.dataset.arrastra })); });
  }
  async _prepareContext(o) {
    const c = await super._prepareContext(o), a = this.document, s = a.system, d = a.type === "descendiente", p = s.pista, sangre = d && !enSimulacion(), q = secuencia(), obj = a.de("objeto");
    const carta = i => ({ i, id: i.id, lineas: i.system.efectos.map(textoEfecto), texto: i.system.descripcion, pagina: i.system.pagina, cura: i.system.efectos.some(e => e.tipo === "curar") });
    return Object.assign(c, {
      descendiente: d, clase: d ? "sangrado" : "sincronia", pistaN: t(d ? "Sangrado" : "Sincronia"), maestro: a.maestro, impedido: a.impedido, sec: q?.name,
      enfoques: ENFOQUES.map(k => ({ k, n: t(`Enfoque.${k}`), img: icono(k), ...s.enfoques[k], eslabones: Array.from({ length: Math.min(200, s.enfoques[k].valor) }, (_, i) => i) })),
      h: helice(p.nivel), porcentaje: PASOS[p.nivel - 1] ?? 0, dados: a.dados,
      pasos: PASOS.map((v, i) => { const e = ESPACIOS.indexOf(i + 1) + 1, hab = e ? a.de("habilidad").find(x => x.system.espacio === e) : null; return { v, i, n: i + 1, on: i < p.nivel, gastado: p.gastados[i], exp: d && i < s.exp, espacio: e, abierto: e && espacioActivo(p.nivel, e), hab: hab && carta(hab), pista: t(i < p.nivel ? (p.gastados[i] ? "Dado.gastado" : "Dado.libre") : "Dado.cerrado") }; }),
      caracteristicos: obj.filter(i => i.system.caracteristico), objetos: obj.filter(i => !i.system.caracteristico && !i.system.temporal), temporales: obj.filter(i => i.system.temporal), huecosCar: Math.max(0, 2 - obj.filter(i => i.system.caracteristico).length), huecos: Math.max(0, 4 - obj.filter(i => !i.system.caracteristico && !i.system.temporal).length),
      rasgos: s.rasgos.map((n, i) => ({ n, i })), fragmentos: a.de("fragmento").map(carta), antepasados: d ? a.antepasados.map(w => ({ w, uuid: w.uuid, name: w.name, img: w.img, lamina: lamina(w.system.epoca), epoca: t(`Epocas.${w.system.epoca}`), cita: s.usos.citas.includes(w.uuid), desventaja: s.usos.desventajas.includes(w.uuid) })) : [], sangre,
      testigo: d ? a.testigoActivo : null, papelN: t(`Papel.${s.papel ?? "antepasado"}`), hitos: d ? a.getFlag(ID, "hitos") ?? 0 : 0, bajadas: d ? a.getFlag(ID, "bajadas") ?? 0 : 0, vacio: !obj.length && !s.rasgos.some(Boolean)
    });
  }
  async _onDropActor(ev, w) {
    if (this.document.type !== "descendiente" || w?.type !== "testigo" || !this.isEditable) return super._onDropActor?.(ev, w);
    if (w.pack) w = game.user.isGM || game.user.can("ACTOR_CREATE") ? await Actor.implementation.create(w.toObject()) : avisar("Aviso.traeDJ"); if (!w) return null;
    if (!this.document.system.antepasados.includes(w.uuid)) await this.document.update({ "system.antepasados": [...this.document.system.antepasados, w.uuid] }); return w;
  }
}
/** Entrar en el Ánimus: un antepasado propio o un eco del mismo marco temporal (22, 82). */
export async function entrar(a) {
  const mios = a.antepasados, q = secuencia(), marco = q?.system.modo === "simulacion" ? q.system.epoca : "", otros = game.actors.filter(w => w.type === "testigo" && !mios.includes(w) && (!marco || w.system.epoca === marco) && (game.user.isGM || w.testUserPermission(game.user, "LIMITED")));
  const grupo = (k, l) => (l.length ? `<optgroup label="${t(k)}">${l.map(w => `<option value="${w.uuid}|${k === "Papel.antepasados" ? "antepasado" : "eco"}">${esc(w.name)} · ${t(`Epocas.${w.system.epoca}`)}</option>`).join("")}</optgroup>` : "");
  if (!mios.length && !otros.length) return avisar("Aviso.sinTestigos");
  const r = await dialogo(t("Animus.titulo"), `<div class="ac-campos"><p>${t("Animus.texto")}</p><label>${t("Animus.quien")}<select name="w">${grupo("Papel.antepasados", mios)}${grupo("Papel.ecos", otros)}</select></label></div>`, [boton("ok", "Animus.entrar", "fa-person-falling", f => f.elements.w.value, { default: true })]);
  if (typeof r !== "string" || !r.includes("|")) return; const [testigo, papel] = r.split("|"); if (!await pedir("cargar", { uuid: a.uuid, testigo, papel })) return avisar("Aviso.testigoOcupado");
  (await fromUuid(testigo))?.sheet.render({ force: true });
}

/* ---------- PNJ y secuencia ---------- */
export class HojaPnj extends Comun(ActorSheetV2) {
  static DEFAULT_OPTIONS = { classes: ["ac-pnj"], position: { width: 560, height: 620 }, window: { icon: "fa-solid fa-user" } };
  static PARTS = parte("pnj");
  async _prepareContext(o) { const c = await super._prepareContext(o); return Object.assign(c, { notasDJRicas: game.user.isGM ? await rico(this.document.system.notasDJ, this.document) : "" }); }
}
const NUEVO = { objetivos: { nombre: "", texto: "", estado: "pendiente", visible: false, desafios: [], debilidades: [] }, desafios: { nombre: "", texto: "", pruebas: 1, hechas: 0, incrementos: 0, superado: false }, debilidades: { nombre: "", texto: "", grave: false, usada: false }, contratiempos: { nombre: "", texto: "", grave: false, veces: 0 } };
export class HojaSecuencia extends Comun(ActorSheetV2) {
  static DEFAULT_OPTIONS = {
    classes: ["ac-secuencia"], position: { width: 780, height: 860 }, window: { icon: "fa-solid fa-film" },
    actions: unaVezCada({
      acEmpezar() { return empezar(this.document); }, acTerminar() { return terminar(this.document); },
      acMas(_e, el) { const r = el.dataset.ruta; return lista(this, r, l => [...l, structuredClone(NUEVO[r.split(".").pop()])]); },
      acMasEn(_e, el) { const { i, k } = el.dataset; return lista(this, "objetivos", l => { l[i][k].push(structuredClone(NUEVO[k])); return l; }); },
      async acMenos(_e, el) { const { ruta, i, k, j } = el.dataset; if (!await confirmar(t("Borrar.titulo"), t("Borrar.textoFila"))) return; return lista(this, ruta, l => { if (k) l[i][k].splice(Number(j), 1); else l.splice(Number(i), 1); return l; }); },
      acPrueba(_e, el) { const { i, j } = el.dataset; return lista(this, "objetivos", l => { const d = l[i].desafios[j]; d.hechas = d.hechas >= d.pruebas ? 0 : d.hechas + 1; d.superado = d.hechas >= d.pruebas; return l; }); },
      acUsada(_e, el) { const { i, j } = el.dataset; return lista(this, "objetivos", l => { const d = l[i].debilidades[j]; d.usada = !d.usada; return l; }); }
    })
  };
  static PARTS = parte("secuencia");
  _onRender(c, o) { super._onRender(c, o); this.enlazarListas(); }
  async _prepareContext(o) {
    const c = await super._prepareContext(o), s = this.document.system;
    return Object.assign(c, { lamina: lamina(s.modo === "actual" ? "actual" : s.epoca), modos: { simulacion: t("Modo.simulacion"), actual: t("Modo.actual") }, modoN: t(`Modo.${s.modo}`), sim: s.modo === "simulacion", p: PASOS[s.sincronia - 1] ?? 0,
      objetivos: s.objetivos.map((x, i) => ({ ...x, i, n: i + 1, estadoN: t(`Objetivo.${x.estado}N`), desafios: x.desafios.map((d, j) => ({ ...d, j, marcas: Array.from({ length: Math.min(200, d.pruebas) }, (_, k) => k < d.hechas) })), debilidades: x.debilidades.map((d, j) => ({ ...d, j, g: t(`Debilidad.${d.grave ? "grave" : "menor"}`) })) })),
      contratiempos: s.contratiempos.map((x, i) => ({ ...x, i, g: t(`Contratiempo.${x.grave ? "grave" : "menor"}`) })) });
  }
}

/* ---------- Cartas y objetos ---------- */
export class HojaItem extends Comun(ItemSheetV2) {
  static DEFAULT_OPTIONS = { classes: ["ac-item"], position: { width: 520, height: 600 }, window: { icon: "fa-solid fa-clone" }, actions: { acMasEfecto() { return lista(this, "efectos", l => [...l, { tipo: "enlace", n: 1, enfoques: [], simbolo: "", solo: "", oReaccion: false, menosDanado: 0, situacion: "" }]); }, acMenosEfecto(_e, el) { return lista(this, "efectos", l => l.filter((_, i) => i !== Number(el.dataset.i))); } } };
  static PARTS = parte("item");
  _onRender(c, o) { super._onRender(c, o); this.enlazarListas(); }
  async _prepareContext(o) {
    const c = await super._prepareContext(o), i = this.document, s = i.system;
    return Object.assign(c, { tipoN: game.i18n.localize(`TYPES.Item.${i.type}`), objeto: i.type === "objeto", habilidad: i.type === "habilidad", fragmento: i.type === "fragmento", clases: { fragmento: t("Clase.fragmento"), esquirla: t("Clase.esquirla"), reliquia: t("Clase.reliquia") }, tipos: Object.fromEntries(TIPOS_EFECTO.map(k => [k, t(`EfectoTipo.${k}`)])), simbolos: { "": "—", ...Object.fromEntries(ENFOQUES.map(k => [k, t(`Enfoque.${k}`)])) },
      efectos: s.efectos?.map((e, n) => ({ ...e, n: n, cantidad: e.n, soloReaccion: e.solo === "reaccion", linea: textoEfecto(e), conSimbolo: ["convertir", "gastar"].includes(e.tipo), lista: ENFOQUES.map(k => ({ k, n: t(`Enfoque.${k}`), on: e.enfoques.includes(k) })) })) });
  }
}
