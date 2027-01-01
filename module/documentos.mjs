/** Actor e Item del sistema. */
import { ENFOQUES, ESPACIOS, icono } from "./config.mjs";
import { bajar, disponibles, espacioActivo, gastar, recuperar, subir } from "./reglas.mjs";
import { ajuste, avisar, nota, t } from "./util.mjs";

const IMG = { descendiente: "dna1", testigo: "crystal-ball", pnj: "three-friends", secuencia: "andromeda-chain", objeto: "light-backpack", habilidad: "checkered-diamond", fragmento: "gems" };
const dibujo = d => ({ img: icono(IMG[d.type] ?? "dna1") });

export class ACActor extends Actor {
  static getDefaultArtwork(d) { const x = dibujo(d); return { ...x, texture: { src: x.img } }; }
  get persona() { return this.type === "descendiente" || this.type === "testigo"; }
  get impedido() { return this.statuses.has("impedido"); }
  get maestro() { return this.type === "descendiente" && this.system.exp === 6; }
  get testigoActivo() { const a = this.system.testigo ? fromUuidSync(this.system.testigo) : null; return a?.type === "testigo" ? a : null; }
  get antepasados() { return (this.system.antepasados ?? []).map(u => fromUuidSync(u)).filter(a => a?.type === "testigo"); }
  get dados() { return disponibles(this.system.pista); }
  de(tipo) { return this.items.filter(i => i.type === tipo).sort((a, b) => a.sort - b.sort); }
  /** Habilidades con su espacio abierto y Fragmento activo de la escena. */
  get fuentes() { return [...this.de("habilidad").filter(i => espacioActivo(this.system.pista?.nivel ?? 0, i.system.espacio)), ...this.de("fragmento").filter(i => i.system.activo)]; }

  async _preCreate(d, o, u) {
    if (await super._preCreate(d, o, u) === false) return false;
    if (this.persona) this.updateSource({ prototypeToken: { actorLink: true, disposition: 1, sight: { enabled: true } } });
  }
  async poner(id, active) { if (this.statuses.has(id) !== active) await this.toggleStatusEffect(id, { active }); }
  /** Marca un daño; con los cuatro puestos, otro fallo deja impedido (101). Devuelve lo que pasó. */
  async danar(k) {
    if (!k) { await this.poner("impedido", true); return "impedido"; }
    await this.update({ [`system.enfoques.${k}.danado`]: true });
    if (this.fuentes.some(i => i.system.efectos.some(e => e.tipo === "impide" && e.enfoques.includes(k)))) { await this.poner("impedido", true); return "impedido"; }
    return "danado";
  }
  async sanar(lista = ENFOQUES) { const c = {}; for (const k of lista) if (this.system.enfoques[k].danado) c[`system.enfoques.${k}.danado`] = false; if (Object.keys(c).length) await this.update(c); if (this.statuses.has("impedido")) await this.poner("impedido", false); return Object.keys(c).length; }
  async gastarDados(n) { const g = gastar(this.system.pista, n); if (!g) return avisar("Aviso.sinDados"); await this.update({ "system.pista.gastados": g }); return true; }
  async recuperarDado() { const g = recuperar(this.system.pista); if (!g) { avisar("Aviso.sinGastados"); return false; } await this.update({ "system.pista.gastados": g }); return true; }
  /** Sube sincronía o sangrado. Quien ya es maestro asesino recupera un dado en su lugar (119). */
  async avanzar() {
    if (this.maestro) return this.recuperarDado();
    const p = subir(this.system.pista); if (!p) return false;
    await this.update({ "system.pista": p }); return true;
  }
  /** Desincronización (117). */
  async desincronizar() {
    if (this.type !== "testigo") return false; const r = bajar(this.system.pista);
    await this.update({ "system.pista": { nivel: r.nivel, gastados: r.gastados } }); await this.poner("impedido", true); await this.poner("desincronizado", true);
    await nota(this, t("Desinc.titulo"), t(r.fallo ? "Desinc.minimo" : "Desinc.texto", { p: [25, 40, 55, 70, 85, 100][r.nivel - 1] }), { rojo: true, pagina: 117 }); return true;
  }
  /** Objetivo clave fallado: se pierde un nivel sin abandonar la escena, salvo en el mínimo (117, 150). */
  async desincronizarNivel() { if (this.system.pista.nivel <= 1) return this.desincronizar(); const r = bajar(this.system.pista); await this.update({ "system.pista": { nivel: r.nivel, gastados: r.gastados } }); return true; }
  /** Una vez por secuencia, por la cita propia o la de un antepasado (107, 109). */
  async usarCita(de = this) {
    const propia = de === this, hecha = propia ? this.system.usos.cita : this.system.usos.citas.includes(de.uuid);
    if (hecha) return avisar("Aviso.citaUsada"); if (!await this.recuperarDado()) return false;
    await this.update(propia ? { "system.usos.cita": true } : { "system.usos.citas": [...this.system.usos.citas, de.uuid] });
    await nota(this, t("Cita.titulo"), t("Cita.texto"), { cita: de.system.cita, deQuien: propia ? "" : de.name, pagina: 107 }); return true;
  }
  /** La desventaja complica a toda la dotación y hace avanzar la pista (76, 108). */
  async usarDesventaja(de = this) {
    const propia = de === this, hecha = propia ? this.system.usos.desventaja : this.system.usos.desventajas.includes(de.uuid);
    if (hecha) return avisar("Aviso.desventajaUsada"); if (!this.maestro && this.system.pista.nivel >= 6) return avisar("Aviso.tope");
    if (!await this.avanzar()) return false;
    await this.update(propia ? { "system.usos.desventaja": true } : { "system.usos.desventajas": [...this.system.usos.desventajas, de.uuid] });
    await nota(this, de.system.desventaja || t("Desventaja"), t(this.maestro ? "DesventajaUso.maestro" : this.type === "testigo" ? "DesventajaUso.sincronia" : "DesventajaUso.sangrado"), { rojo: true, deQuien: propia ? "" : de.name, pagina: 108 }); return true;
  }
  /** Nueva secuencia: nivel de partida, dados y usos a punto. Los daños los decide quien dirige (101). */
  async empezar({ nivel, continuar = false } = {}) {
    nivel ??= this.type === "descendiente" ? this.system.exp : this.system.pista.nivel;
    const g = this.system.pista.gastados; await this.update({ "system.pista": { nivel, gastados: continuar ? g.map((x, i) => x && i < nivel) : Array(6).fill(false) }, "system.usos": { cita: false, desventaja: false, citas: [], desventajas: [] } });
    for (const i of this.de("fragmento")) if (i.system.gastado || i.system.activo) await i.update({ "system.gastado": false, "system.activo": false });
    await this.poner("desincronizado", false);
  }
  /** Fin de secuencia: fuera lo temporal y, al salir de una simulación, las habilidades (107, 114). */
  async terminar() { const ids = this.items.filter(i => (i.type === "objeto" && i.system.temporal) || (i.type === "habilidad" && this.type === "testigo")).map(i => i.id); if (ids.length) await this.deleteEmbeddedDocuments("Item", ids); }
  async nuevaEscena() {
    if (this.statuses.has("desincronizado")) { await this.poner("desincronizado", false); await this.poner("impedido", false); }
    for (const i of this.de("fragmento")) if (i.system.activo) await i.update({ "system.activo": false });
  }
  getRollData() { const s = this.system; return { ...Object.fromEntries(ENFOQUES.map(k => [k, s.enfoques?.[k]?.valor ?? 0])), nivel: s.pista?.nivel ?? 0, exp: s.exp ?? 0 }; }
}

export class ACItem extends Item {
  static getDefaultArtwork(d) { return dibujo(d); }
  async _preCreate(d, o, u) {
    if (await super._preCreate(d, o, u) === false) return false;
    const a = this.actor; if (!a) return;
    if (!a.persona) { avisar("Aviso.sinSitio"); return false; }
    if (this.type === "objeto") {
      const l = a.de("objeto").filter(i => !i.system.temporal);
      if (!this.system.temporal && l.length >= 6) this.updateSource({ "system.temporal": true, "system.caracteristico": false });
      else if (this.system.caracteristico && l.filter(i => i.system.caracteristico).length >= 2) this.updateSource({ "system.caracteristico": false });
    }
    if (this.type === "habilidad" && !this.system.espacio) {
      const usados = a.de("habilidad").map(i => i.system.espacio), libre = [1, 2, 3].find(n => !usados.includes(n));
      if (!libre) { avisar("Aviso.sinEspacio"); return false; } this.updateSource({ "system.espacio": libre });
    }
    if (this.type === "fragmento") this.updateSource({ "system.activo": false, "system.gastado": false });
  }
  /** Solo un Fragmento activo por escena y personaje (174). */
  async activar() {
    const s = this.system, a = this.actor; if (this.type !== "fragmento" || !a) return;
    if (!s.activo) for (const i of a.de("fragmento")) if (i.system.activo) return ajuste("unFragmento") ? avisar("Aviso.otroFragmento", { n: i.name }) : this.update({ "system.activo": true });
    return this.update({ "system.activo": !s.activo });
  }
  /** Recuperación del Fragmento, una vez por secuencia. */
  async curar() {
    if (this.system.gastado) return avisar("Aviso.yaCurado"); if (!this.system.activo) return avisar("Aviso.sinActivar");
    if (!this.actor.system.danos.value && !this.actor.impedido) return avisar("Aviso.ileso");
    await this.update({ "system.gastado": true }); await this.actor.sanar(); return nota(this.actor, this.name, t("Curado"), { pagina: this.system.pagina });
  }
}
export { ESPACIOS };
