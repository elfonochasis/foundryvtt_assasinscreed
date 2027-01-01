/** Modelos de datos. */
import { ENFOQUES, EPOCAS, TIPOS_EFECTO } from "./config.mjs";
const { ArrayField: L, BooleanField: B, HTMLField: H, NumberField: N, SchemaField: S, StringField: T } = foundry.data.fields;
const num = (initial, min = 0, max = 99) => new N({ required: true, nullable: false, integer: true, initial, min, max });
const txt = (initial = "") => new T({ required: true, blank: true, initial });
const si = (initial = false) => new B({ required: true, initial });
const op = (choices, initial) => new T({ required: true, blank: choices.includes(""), choices, initial: initial ?? choices[0] });
const lista = (c, initial = []) => new L(c, { required: true, initial });
const modificador = () => ({ nombre: txt(), n: num(1, -6, 6), enfoques: lista(op(ENFOQUES)), solo: op(["", "reaccion"]), para: txt(), escena: si() });

class Base extends foundry.abstract.TypeDataModel { static defineSchema() { return { descripcion: new H({ required: true, blank: true, initial: "" }) }; } }
const ficha = nota => ({
  identidad: txt(), cita: txt(), epoca: op(EPOCAS, nota), idiomas: txt(), desventaja: txt(),
  rasgos: lista(txt(), ["", ""]),
  enfoques: new S(Object.fromEntries(ENFOQUES.map(k => [k, new S({ valor: num(3, 1, 9), danado: si() })]))),
  pista: new S({ nivel: num(0, 0, 6), gastados: lista(si(), [false, false, false, false, false, false]) }),
  usos: new S({ cita: si(), desventaja: si(), citas: lista(txt()), desventajas: lista(txt()) }),
  notas: new H({ required: true, blank: true, initial: "" })
});
class Persona extends Base {
  prepareDerivedData() {
    const g = this.pista.gastados; while (g.length < 6) g.push(false);
    this.danos = { value: ENFOQUES.filter(k => this.enfoques[k].danado).length, max: 4 };
    this.adicionales = { value: g.filter((x, i) => i < this.pista.nivel && !x).length, max: this.pista.nivel };
  }
}
export class Descendiente extends Persona { static defineSchema() { return { ...super.defineSchema(), ...ficha("actual"), edad: txt(), exp: num(0, 0, 6), antepasados: lista(txt()), testigo: txt(), papel: op(["antepasado", "eco"]) }; } }
export class Testigo extends Persona { static defineSchema() { return { ...super.defineSchema(), ...ficha("monarquia"), origen: txt() }; } }
export class Pnj extends Base { static defineSchema() { return { ...super.defineSchema(), papel: txt(), cita: txt(), epoca: op(EPOCAS, "actual"), notasDJ: new H({ required: true, blank: true, initial: "" }) }; } }
export class Secuencia extends Base {
  static defineSchema() {
    return {
      ...super.defineSchema(), modo: op(["simulacion", "actual"]), epoca: op(EPOCAS, "monarquia"), ubicacion: txt(), fecha: txt(), iniciada: si(), escena: num(1, 1, 999), reaccionSiempre: si(),
      objetivos: lista(new S({ nombre: txt(), texto: txt(), estado: op(["pendiente", "logrado", "fallado"]), visible: si(),
        desafios: lista(new S({ nombre: txt(), texto: txt(), pruebas: num(1, 1, 20), hechas: num(0, 0, 20), incrementos: num(0, 0, 6), superado: si() })),
        debilidades: lista(new S({ nombre: txt(), texto: txt(), grave: si(), usada: si() })) })),
      contratiempos: lista(new S({ nombre: txt(), texto: txt(), grave: si(), veces: num(0) })),
      modificadores: lista(new S(modificador())), notas: new H({ required: true, blank: true, initial: "" })
    };
  }
  prepareDerivedData() { this.sincronia = Math.min(6, Math.max(0, 6 - this.objetivos.length)); }
}
export const efecto = () => new S({ tipo: op(TIPOS_EFECTO), n: num(1, 0, 6), enfoques: lista(op(ENFOQUES)), simbolo: op(["", ...ENFOQUES]), solo: op(["", "reaccion"]), oReaccion: si(), menosDanado: num(0, 0, 6), situacion: txt() });
export class Objeto extends Base { static defineSchema() { return { ...super.defineSchema(), caracteristico: si(), temporal: si() }; } }
export class Habilidad extends Base { static defineSchema() { return { ...super.defineSchema(), espacio: num(0, 0, 3), pagina: txt(), efectos: lista(efecto()) }; } }
export class Fragmento extends Base { static defineSchema() { return { ...super.defineSchema(), clase: op(["fragmento", "esquirla", "reliquia"]), pagina: txt(), activo: si(), gastado: si(), poderes: txt(), efectos: lista(efecto()) }; } }
export const ACTORES = { descendiente: Descendiente, testigo: Testigo, pnj: Pnj, secuencia: Secuencia }, ITEMS = { objeto: Objeto, habilidad: Habilidad, fragmento: Fragmento };
