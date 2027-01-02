/** Pruebas de enfoque y de reacción, de principio a fin. */
import { CARAS, DADO, ENFOQUES, ID, icono } from "./config.mjs";
import { afecta, disponibles, dificultad, evaluar, sumar } from "./reglas.mjs";
import { ajuste, avisar, boton, dialogo, esc, miPersonaje, pintar, plural, repintar, secuencia, t, tarjeta, enSimulacion } from "./util.mjs";
import { unaVez } from "./uno-a-uno.mjs";

/** Frase propia que resume un efecto. Así el compendio no copia el texto de las cartas. */
export function textoEfecto(e) {
  const donde = e.enfoques.length ? e.enfoques.map(k => t(`Enfoque.${k}`)).join(", ") : t("Efecto.todas"), s = e.simbolo ? t(`Enfoque.${e.simbolo}`) : "";
  const base = plural(`Efecto.${e.tipo}`, e.n, { donde, s });
  return `${base}${e.solo === "reaccion" ? ` ${t("Efecto.soloReaccion")}` : e.oReaccion ? ` ${t("Efecto.oReaccion")}` : ""}${e.menosDanado ? ` ${t("Efecto.menos", { n: e.menosDanado })}` : ""}${e.situacion ? ` ${t("Efecto.si", { x: e.situacion })}` : ""}`;
}

/** Todo lo que puede entrar en una prueba: rasgos, equipo, cartas, Fragmento y lo que impone la secuencia. */
export function opciones(a, ctx) {
  const l = [], s = a.system, credo = { tipo: "credo", n: 1, enfoques: [], solo: "", situacion: "" };
  const mete = (grupo, nombre, efecto, x = {}) => l.push({ id: l.length, grupo, nombre, efecto, auto: false, ...x });
  s.rasgos.forEach(r => r && mete("rasgo", r, credo));
  for (const i of a.de("objeto")) if (i.system.caracteristico) mete("equipo", i.name, credo);
  // En la época actual valen también los rasgos y el equipo característico de los antepasados (109).
  if (a.type === "descendiente") for (const w of a.antepasados) {
    w.system.rasgos.forEach(r => r && mete("sangrado", r, credo, { de: w.name }));
    for (const i of w.de("objeto")) if (i.system.caracteristico) mete("sangrado", i.name, credo, { de: w.name, pide: true });
  }
  for (const i of a.fuentes) for (const e of i.system.efectos) if (!["curar", "impide"].includes(e.tipo) && afecta(e, ctx)) mete(i.type, i.name, e, { auto: !e.situacion && e.tipo !== "gastar", fijo: e.tipo === "exige", detalle: textoEfecto(e) });
  const q = secuencia(); if (q) for (const m of q.system.modificadores) {
    if ((m.para && m.para !== a.uuid) || (m.solo === "reaccion" && !ctx.reaccion) || (m.enfoques.length && !m.enfoques.includes(ctx.enfoque)) || !m.n) continue;
    const e = { tipo: m.n > 0 ? "exige" : "incremento", n: Math.abs(m.n), enfoques: m.enfoques, solo: m.solo, situacion: "" }; mete("secuencia", m.nombre || t("Modificador"), e, { auto: true, detalle: textoEfecto(e) });
  }
  return l;
}
const grupos = l => ["rasgo", "equipo", "sangrado", "habilidad", "fragmento", "secuencia"].map(g => ({ g, n: t(`Grupo.${g}`), l: l.filter(o => o.grupo === g) })).filter(g => g.l.length);

/**
 * Hace una prueba. rapido: sin diálogo, con lo automático. En una reacción el enfoque lo elige quien tira (98).
 */
export async function probar(a, enfoque = "", { reaccion = false, rapido = false, incrementos = 0, motivo = "" } = {}) {
  if (!a?.persona) return avisar("Aviso.sinPersonaje"); if (!a.isOwner) return avisar("Aviso.sinPermiso"); if (a.impedido) return avisar("Aviso.impedido", { n: a.name });
  if (a.type === "descendiente" && enSimulacion() && a.testigoActivo) ui.notifications.info(t("Aviso.estasDentro", { n: a.testigoActivo.name }));
  enfoque ||= ENFOQUES.reduce((m, k) => (a.system.enfoques[k].valor < a.system.enfoques[m].valor ? k : m));
  return unaVez(`probar.${a.uuid}`, async () => {
    let v = { enfoque, reaccion, pedidos: incrementos, elegidas: null, motivo };
    if (!rapido) {
      const ctx = { enfoque, reaccion }, datos = k => { const l = opciones(a, { enfoque: k, reaccion }); return l; };
      const cuerpo = async k => pintar("dialogo-opciones", { grupos: grupos(datos(k)) });
      const r = await dialogo(t(reaccion ? "Prueba.reaccion" : "Prueba.enfoque", { n: a.name }), await pintar("dialogo-prueba", { ...ctx, motivo, incrementos, enfoques: ENFOQUES.map(k => ({ k, n: t(`Enfoque.${k}`), img: icono(k), sel: k === enfoque, ...a.system.enfoques[k] })), cuerpo: await cuerpo(enfoque), danado: a.system.enfoques[enfoque].danado }), [
        boton("tirar", "Prueba.tirar", "fa-dice", f => ({ enfoque: f.elements.enfoque.value, reaccion: f.elements.reaccion.checked, pedidos: Math.max(0, Math.min(9, Number(f.elements.incrementos.value) || 0)), motivo: f.elements.motivo.value, elegidas: [...f.querySelectorAll("[name=op]:checked")].map(x => Number(x.value)) }), { default: true })
      ], { width: 560, icon: "fa-solid fa-dice", render: (_e, d) => {
        const raiz = d.element ?? d, f = raiz.querySelector("form") ?? raiz, zona = raiz.querySelector(".ac-opciones");
        const cuenta = () => { const k = f.elements.enfoque.value, l = opciones(a, { enfoque: k, reaccion: f.elements.reaccion.checked }), e = [...f.querySelectorAll("[name=op]:checked")].map(x => l[Number(x.value)]?.efecto).filter(Boolean), s = sumar(e, a.system.danos.value), D = dificultad(a.system.enfoques[k].valor, Math.max(0, Number(f.elements.incrementos.value) || 0) + s.exige, s.gratis, ajuste("compensar")); raiz.querySelector(".ac-dif b").textContent = D.total; raiz.querySelector(".ac-dif small").textContent = D.ventajas ? plural("Prueba.ventajas", D.ventajas) : ""; raiz.querySelector(".ac-aviso").hidden = !(a.system.enfoques[k].danado || f.elements.reaccion.checked); };
        const cambia = async () => { zona.innerHTML = await pintar("dialogo-opciones", { grupos: grupos(opciones(a, { enfoque: f.elements.enfoque.value, reaccion: f.elements.reaccion.checked })) }); cuenta(); };
        f.addEventListener("change", ev => (["enfoque", "reaccion"].includes(ev.target.name) ? cambia() : cuenta())); f.addEventListener("input", ev => { if (ev.target.name === "incrementos") cuenta(); }); cuenta();
      } });
      if (!r || r === "tirar") return null; v = r;
    }
    const l = opciones(a, v), usa = v.elegidas ? v.elegidas.map(i => l[i]).filter(Boolean) : l.filter(o => o.auto), s = sumar(usa.map(o => o.efecto), a.system.danos.value), en = a.system.enfoques[v.enfoque], D = dificultad(en.valor, v.pedidos + s.exige, s.gratis, ajuste("compensar"));
    const roll = new Roll(`6d${DADO}`); await roll.evaluate();
    const datos = {
      uuid: a.uuid, nombre: a.name, img: a.img, pista: a.type === "testigo" ? "sincronia" : "sangrado", enfoque: v.enfoque, reaccion: v.reaccion, danado: en.danado, motivo: v.motivo, base: en.valor, pedidos: v.pedidos + s.exige, cubiertos: D.cubiertos, dificultad: D.total, ventajas: D.ventajas,
      credo: s.credo, extra: s.extra, convertir: s.convertir, gastar: s.gastar, repetir: s.repetir, usadas: usa.map(o => ({ n: o.nombre, de: o.de ?? "", g: o.grupo })), dados: roll.dice[0].results.map(x => ({ v: x.result })), tirados: false, cerrada: false, hecho: "", antes: null
    };
    await completar(a, datos); const m = await tarjeta("chat-prueba", datos, { actor: a, rolls: [roll] });
    if (!datos.exito && !datos.opcionDados && !datos.opcionRepetir && ajuste("cerrarSolo")) await cerrar(m);
    return m;
  });
}

/** Pone al día lo que se ve en la tarjeta. */
async function completar(a, d) {
  const r = evaluar(d); Object.assign(d, r, {
    titulo: t(`Enfoque.${d.enfoque}`), icono: icono(d.enfoque), caras: d.dados.map(x => ({ ...x, k: CARAS[x.v], img: icono(CARAS[x.v]), n: t(`Cara.${CARAS[x.v]}`), vale: !x.fuera && r.partes.some(p => p.k === CARAS[x.v] && p.n) })),
    suma: r.partes.map(p => ({ n: p.n, t: p.k === "extra" ? t("Prueba.anadidos") : t(`Cara.${p.k}`) })), gastos: r.gastables.map(g => t("Prueba.gastable", { n: g.n, s: t(`Cara.${g.simbolo}`), x: g.texto })),
    contra: r.contratiempo ? t(`Contratiempo.${r.contratiempo}`) : "", incTexto: r.incrementos ? plural("Prueba.gratuitos", r.incrementos) : ""
  });
  const libres = a ? disponibles(a.system.pista) : 0;
  d.opcionDados = !d.cerrada && !d.tirados && libres > 0 ? Array.from({ length: libres }, (_, i) => i + 1) : null; d.opcionRepetir = !d.cerrada && d.repetir > 0 && r.abstergo > 0 ? Math.min(d.repetir, r.abstergo) : 0;
  return d;
}
const abre = async m => { const d = foundry.utils.deepClone(m.flags[ID].datos); return { d, a: await fromUuid(d.uuid) }; };

/** Dados adicionales: todos a la vez y una sola vez por prueba (112). */
export async function adicionales(m, n) {
  const { d, a } = await abre(m); if (!a || d.cerrada || d.tirados || !Number.isInteger(n) || n < 1) return; if (!await a.gastarDados(n)) return;
  const roll = new Roll(`${n}d${DADO}`); await roll.evaluate(); d.dados.push(...roll.dice[0].results.map(x => ({ v: x.result, mas: true }))); d.tirados = n; await completar(a, d); await repintar(m, d, { rolls: [...m.rolls, roll] });
  if (!d.opcionRepetir && !d.exito && ajuste("cerrarSolo")) await cerrar(m);
}
/** Repite resultados Abstergo por una carta. Se decide de una vez. */
export async function repetir(m) {
  const { d, a } = await abre(m); if (!a || d.cerrada || !d.opcionRepetir) return; const n = d.opcionRepetir, roll = new Roll(`${n}d${DADO}`); await roll.evaluate();
  let i = 0; for (const x of d.dados) if (x.v === 1 && !x.fuera && i < n) { x.fuera = true; i++; } d.dados.push(...roll.dice[0].results.map(x => ({ v: x.result, rep: true }))); d.repetir = 0; await completar(a, d); await repintar(m, d, { rolls: [...m.rolls, roll] });
  if (!d.opcionDados && !d.exito && ajuste("cerrarSolo")) await cerrar(m);
}
/** Da por bueno el resultado y aplica el daño si ha fallado (100-101). */
export async function cerrar(m) {
  return unaVez(`cerrar.${m.id}`, async () => {
    const { d, a } = await abre(m); if (!a || d.cerrada) return; d.antes = { danado: ENFOQUES.filter(k => a.system.enfoques[k].danado), impedido: a.impedido };
    if (!d.exito) {
      let k = d.enfoque; const libres = ENFOQUES.filter(x => !a.system.enfoques[x].danado);
      if (!libres.includes(k)) {
        if (libres.length > 1) { const r = await dialogo(t("Dano.titulo"), `<p>${t("Dano.texto", { x: t(`Enfoque.${k}`) })}</p>`, libres.map((x, i) => ({ action: x, label: t(`Enfoque.${x}`), icon: "fa-solid fa-heart-crack", default: !i, callback: () => x }))); if (!libres.includes(r)) return; k = r; } else k = libres[0] ?? "";
      }
      const q = await a.danar(k); d.hecho = q === "impedido" ? t("Hecho.impedido") : t("Hecho.dano", { x: t(`Enfoque.${k}`) }); d.fuera = q === "impedido" && a.type === "testigo";
    }
    d.cerrada = true; d.otraReaccion = !d.reaccion && !!secuencia()?.system.reaccionSiempre; await completar(a, d); await repintar(m, d);
  });
}
/** Devuelve daños, impedimento y dados adicionales a como estaban. */
export async function deshacer(m) {
  const { d, a } = await abre(m); if (!a || !d.cerrada || !d.antes) return; const c = {}; for (const k of ENFOQUES) c[`system.enfoques.${k}.danado`] = d.antes.danado.includes(k);
  await a.update(c); await a.poner("impedido", d.antes.impedido); if (!d.antes.impedido) await a.poner("desincronizado", false);
  for (let i = 0; i < (d.tirados || 0); i++) { const g = a.system.pista.gastados; if (g.some(Boolean)) await a.recuperarDado(); }
  Object.assign(d, { cerrada: true, antes: null, hecho: t("Hecho.deshecho"), fuera: false, otraReaccion: false }); await completar(a, d); await repintar(m, d);
}
/** Quien dirige pide una prueba a la mesa. */
export const pedirPrueba = ({ enfoque = "", reaccion = false, incrementos = 0, motivo = "" } = {}) => tarjeta("chat-peticion", { enfoque, reaccion, incrementos, motivo, titulo: enfoque ? t(`Enfoque.${enfoque}`) : t("Reaccion"), icono: enfoque ? icono(enfoque) : icono("sword-wound"), pide: incrementos ? plural("Prueba.incrementos", incrementos) : "" });

const ACCIONES = {
  dados: (m, b) => adicionales(m, Number(b.closest(".ac-fila").querySelector("select").value)), repetir: m => repetir(m), cerrar: m => cerrar(m), deshacer: m => deshacer(m),
  responder: m => { const d = m.flags[ID].datos; return probar(miPersonaje(), d.enfoque, d); }, reaccion: async m => probar(await fromUuid(m.flags[ID].datos.uuid), "", { reaccion: true }),
  async desincronizar(m) { const { d, a } = await abre(m); if (!a || !d.fuera) return; d.fuera = false; await repintar(m, d); await a.desincronizar(); },
  async conservar(m) { const { d } = await abre(m); d.fuera = false; await repintar(m, d); }
};
export function prepararMensaje(m, html) {
  const f = m.flags?.[ID]; if (!f) return; html.classList.add(ID, "ac-mensaje"); const d = f.datos ?? {}, a = d.uuid ? fromUuidSync(d.uuid) : null;
  for (const b of html.querySelectorAll("[data-ac]")) {
    const k = b.dataset.ac, libre = k === "responder", solo = b.dataset.dj !== undefined;
    if ((solo && !game.user.isGM) || (!libre && !(m.isOwner && a?.isOwner))) { (b.closest("[data-quita]") ?? b).remove(); continue; }
    b.addEventListener("click", async ev => { ev.preventDefault(); if (b.disabled) return; b.disabled = true; try { await ACCIONES[k]?.(m, b); } finally { b.disabled = false; } });
  }
}
