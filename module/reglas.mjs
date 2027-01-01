/** Las cuentas del juego, sin nada de Foundry. Cada función dice su página del Manual del Ánimus. */
import { CARAS, ESPACIOS, PASOS } from "./config.mjs";

export const contar = dados => { const c = Object.fromEntries(CARAS.slice(1).map(k => [k, 0])); for (const d of dados) if (!d.fuera) c[CARAS[d.v]]++; return c; };

/** ¿Afecta este efecto a la prueba? Los que piden una situación concreta los confirma la mesa. */
export const afecta = (e, { enfoque, reaccion }) => {
  if (e.solo === "reaccion" && !reaccion) return false;
  return !e.enfoques.length || e.enfoques.includes(enfoque) || (e.oReaccion && reaccion);
};

/** Suma los efectos elegidos. `danos`: cuántos enfoques hay dañados. */
export function sumar(efectos, danos = 0) {
  const r = { credo: 0, extra: 0, gratis: 0, exige: 0, repetir: 0, convertir: {}, gastar: [] };
  for (const e of efectos) {
    if (e.tipo === "enlace") r.extra += e.n;
    else if (e.tipo === "credo") r.credo += e.n;
    else if (e.tipo === "incremento") r.gratis += Math.max(0, e.n - (danos ? e.menosDanado ?? 0 : 0));
    else if (e.tipo === "exige") r.exige += e.n;
    else if (e.tipo === "repetir") r.repetir += e.n;
    else if (e.tipo === "convertir") r.convertir[e.simbolo] = (r.convertir[e.simbolo] ?? 0) + e.n;
    else if (e.tipo === "gastar") r.gastar.push({ simbolo: e.simbolo, n: e.n, texto: e.situacion });
  }
  return r;
}

/** Dificultad (104): cada incremento pedido suma 1. Los gratuitos de cartas y debilidades cubren los pedidos; lo que sobra es ventaja si hay éxito. */
export function dificultad(base, pedidos, gratis, compensan = true) {
  const cubre = compensan ? Math.min(pedidos, gratis) : 0;
  return { total: base + pedidos - cubre, ventajas: gratis - cubre, cubiertos: cubre };
}

/** Resultado de una prueba (100-105). */
export function evaluar(p) {
  const c = contar(p.dados), partes = [{ k: p.enfoque, n: c[p.enfoque] }], credo = Math.min(c.credo, p.credo ?? 0);
  if (credo) partes.push({ k: "credo", n: credo });
  // Un dado nunca cuenta dos veces: lo que ya es enlace por su símbolo no se convierte.
  for (const [k, n] of Object.entries(p.convertir ?? {})) if (k !== p.enfoque && k !== "credo") { const x = Math.min(c[k], n); if (x) partes.push({ k, n: x }); }
  if (p.extra) partes.push({ k: "extra", n: p.extra });
  const enlaces = partes.reduce((a, x) => a + x.n, 0), exito = enlaces >= p.dificultad, sobran = Math.max(0, enlaces - p.dificultad);
  const hay = (p.reaccion || p.danado) && c.abstergo > 0;
  return {
    cuenta: c, partes, enlaces, exito, sobran, incrementos: exito ? Math.floor(sobran / 2) + (p.ventajas ?? 0) : 0,
    contratiempo: hay ? (c.abstergo >= 3 ? "grave" : "menor") : "", abstergo: c.abstergo,
    gastables: (p.gastar ?? []).filter(g => c[g.simbolo] >= g.n && g.simbolo !== p.enfoque)
  };
}

/** Pista de sincronía o sangrado: dados sin gastar (111). */
export const disponibles = p => Array.from({ length: 6 }, (_, i) => i < p.nivel && !p.gastados[i]).filter(Boolean).length;
export function gastar(p, n) { const g = [...p.gastados]; for (let i = 5; i >= 0 && n > 0; i--) if (i < p.nivel && !g[i]) { g[i] = true; n--; } return n ? null : g; }
export function recuperar(p) { const g = [...p.gastados], i = g.findIndex((x, k) => x && k < p.nivel); if (i < 0) return null; g[i] = false; return g; }
/** Sube un nivel; al llegar se gana su dado (111). */
export function subir(p) { if (p.nivel >= 6) return null; const g = [...p.gastados]; g[p.nivel] = false; return { nivel: p.nivel + 1, gastados: g }; }
/** Baja un nivel y pierde su dado (117). Del 25 % no se baja: queda impedido el resto de la escena. */
export const bajar = p => (p.nivel <= 1 ? { nivel: 1, gastados: [...p.gastados], fallo: true } : { nivel: p.nivel - 1, gastados: p.gastados.map((x, i) => (i >= p.nivel - 1 ? false : x)), fallo: false });
export const espacioActivo = (nivel, espacio) => nivel >= (ESPACIOS[espacio - 1] ?? 99);
export const sincroniaInicial = objetivos => Math.min(6, Math.max(0, 6 - objetivos));
export const porcentaje = n => (n ? PASOS[n - 1] : 0);
/** Niveles de EXP que bajan una dificultad (119). */
export const bajaDificultad = n => n > 0 && n % 2 === 0;
