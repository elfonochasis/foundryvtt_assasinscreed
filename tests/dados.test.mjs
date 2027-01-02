/** El dado propio del juego: caras en el orden del manual, imágenes, textos y nombre con el que se guarda. */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const raiz = new URL("../", import.meta.url), lee = f => fs.readFileSync(new URL(f, raiz), "utf8"), hooks = {};
class Die { constructor(d) { this.faces = d.faces; this.results = []; } getResultCSS(r) { return ["die", r.result === 1 && "min", r.result === this.faces && "max"]; } }
test("El dado propio", async () => {
  const antes = { Hooks: globalThis.Hooks, foundry: globalThis.foundry, CONFIG: globalThis.CONFIG, game: globalThis.game, Handlebars: globalThis.Handlebars };
  const es = JSON.parse(lee("lang/es.json")), localize = k => k.split(".").reduce((o, x) => o?.[x], es) ?? k;
  Object.assign(globalThis, { Hooks: { once: (h, f) => (hooks[h] = f) }, foundry: { dice: { terms: { Die } } }, CONFIG: { Dice: { terms: {} } }, game: { i18n: { localize } }, Handlebars: { SafeString: class { constructor(s) { this.s = s; } toString() { return this.s; } } } });
  try {
    const { registrarDados, contarSimbolos } = await import("../module/dados.mjs");
    const llamada = lee("assasinscreed.mjs").match(/^registrarDados\(([\s\S]*?)\);$/m)[1];
    const { ID, RUTA, CARAS, DADO, icono, rutaDados } = await import("../module/config.mjs");
    registrarDados(new Function("ID", "CARAS", "DADO", "rutaDados", `return (${llamada})`)(ID, CARAS, DADO, rutaDados));
    hooks.init();
    const Clase = CONFIG.Dice.terms.a, dado = new Clase();
    assert.deepEqual(Clase.CARAS, ["abstergo", "accion", "sigilo", "ingenio", "social", "credo"]);
    assert.equal(Clase.name, "Dado_assasinscreed_a"); // si cambia, las tiradas guardadas pierden sus símbolos
    assert.equal(dado.faces, 6);
    Clase.CARAS.forEach((c, i) => {
      for (const s of ["", "-chat"]) assert.ok(fs.existsSync(new URL(`assets/dados/${c}${s}.webp`, raiz)), c + s);
      const html = String(dado.getResultLabel({ result: i + 1 }));
      assert.match(html, new RegExp(`/${c}-chat\\.webp`)); assert.doesNotMatch(html, /alt="[^"]*\./); // texto traducido, no la clave
    });
    const v = { simbolosManual: true, carpetaDados: "" }, etiqueta = () => String(dado.getResultLabel({ result: 1 })); game.settings = { get: (_i, k) => v[k] };
    assert.match(etiqueta(), /systems\/assasinscreed/); v.carpetaDados = "mi-manual/dados"; assert.match(etiqueta(), /"mi-manual\/dados\/abstergo-chat\.webp/); assert.equal(icono("credo"), "mi-manual/dados/credo-simbolo.webp"); assert.match(icono("sword-wound"), /^systems/);
    v.simbolosManual = false; assert.match(icono("credo"), /^systems.*\.svg$/);
    dado.results = [1, 2, 2, 6].map((result, i) => ({ result, active: i !== 2 }));
    assert.deepEqual(contarSimbolos({ dice: [dado] }), { abstergo: 1, accion: 1, credo: 1 });
  } finally { Object.assign(globalThis, antes); }
});
