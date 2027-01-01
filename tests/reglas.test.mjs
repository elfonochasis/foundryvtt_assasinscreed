/** Las cuentas, con los ejemplos resueltos del Manual del Ánimus (páginas entre paréntesis). */
import assert from "node:assert/strict";
import test from "node:test";
import { afecta, bajar, dificultad, disponibles, espacioActivo, evaluar, gastar, recuperar, sincroniaInicial, subir, sumar } from "../module/reglas.mjs";
const D = s => [...s].map(v => ({ v: Number(v) })), p = (dados, x = {}) => evaluar({ enfoque: "accion", dificultad: 2, dados: D(dados), ...x }); // 1 Abstergo, 2 Acción, 3 Sigilo, 4 Ingenio, 5 Social, 6 Credo
test("Un éxito con dos de más da un incremento gratuito (105)", () => { const r = p("222664", { dificultad: dificultad(2, 1, 0).total, credo: 2 }); assert.equal(r.enlaces, 5); assert.ok(r.exito); assert.equal(r.incrementos, 1); });
test("Un rasgo convierte un solo Credo (124)", () => { const r = p("333615", { enfoque: "sigilo", credo: 1 }); assert.equal(r.enlaces, 4); assert.equal(r.incrementos, 1); assert.equal(p("333666", { enfoque: "sigilo", credo: 1 }).enlaces, 4); });
test("Contratiempo: con daño o en reacción, aunque haya éxito (100, 102)", () => {
  assert.equal(p("222111").contratiempo, ""); assert.equal(p("222111", { danado: true }).contratiempo, "grave"); assert.ok(p("222111", { danado: true }).exito); assert.equal(p("223451", { reaccion: true }).contratiempo, "menor"); assert.equal(p("223411", { reaccion: true }).contratiempo, "menor"); assert.equal(p("223455", { reaccion: true }).contratiempo, "");
});
test("Cada dado cuenta una vez y las conversiones tienen tope", () => { assert.equal(p("244555", { convertir: { ingenio: 1, social: 2 } }).enlaces, 4); assert.equal(p("444555", { enfoque: "ingenio", convertir: { ingenio: 1 } }).enlaces, 3); });
test("Los dados repetidos dejan de contar", () => { const r = evaluar({ enfoque: "accion", dificultad: 2, reaccion: true, dados: [{ v: 1, fuera: true }, ...D("23456"), { v: 2 }] }); assert.equal(r.contratiempo, ""); assert.equal(r.enlaces, 2); });
test("Incrementos pedidos y gratuitos (104)", () => { assert.deepEqual(dificultad(2, 2, 1), { total: 3, ventajas: 0, cubiertos: 1 }); assert.deepEqual(dificultad(2, 0, 2), { total: 2, ventajas: 2, cubiertos: 0 }); assert.deepEqual(dificultad(2, 2, 1, false), { total: 4, ventajas: 1, cubiertos: 0 }); });
test("La ventaja de una carta solo llega con el éxito", () => { assert.equal(p("234511", { ventajas: 1 }).incrementos, 0); assert.equal(p("223511", { ventajas: 1 }).incrementos, 1); });
test("Un Fragmento pierde fuerza con daños", () => { const e = { tipo: "incremento", n: 2, menosDanado: 1, enfoques: ["accion"] }; assert.equal(sumar([e], 0).gratis, 2); assert.equal(sumar([e], 3).gratis, 1); });
test("A qué pruebas afecta un efecto", () => { const e = { enfoques: ["accion"], solo: "", oReaccion: true }; assert.ok(afecta(e, { enfoque: "social", reaccion: true })); assert.ok(!afecta(e, { enfoque: "social", reaccion: false })); assert.ok(!afecta({ enfoques: [], solo: "reaccion" }, { enfoque: "accion", reaccion: false })); });
test("Sincronía inicial: 6 menos los objetivos (116)", () => { assert.equal(sincroniaInicial(3), 3); assert.equal(sincroniaInicial(8), 0); });
test("La pista sube con su dado, y al bajar lo pierde (111, 117)", () => {
  let q = { nivel: 2, gastados: [true, false, false, false, false, false] }; assert.equal(disponibles(q), 1); q = subir(q); assert.equal(disponibles(q), 2); const b = bajar(q); assert.equal(b.nivel, 2); assert.equal(disponibles(b), 1); assert.ok(bajar({ nivel: 1, gastados: [false] }).fallo); assert.equal(subir({ nivel: 6, gastados: [] }), null);
  assert.equal(gastar(q, 3), null); q.gastados = gastar(q, 2); assert.equal(disponibles(q), 0); q.gastados = recuperar(q); assert.equal(disponibles(q), 1);
});
test("Espacios de habilidad al 25, 55 y 85 % (114)", () => assert.deepEqual([1, 2, 3, 4, 5, 6].map(n => [1, 2, 3].filter(e => espacioActivo(n, e)).length), [1, 1, 2, 2, 3, 3]));
