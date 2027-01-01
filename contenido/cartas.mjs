/** Cartas como datos de regla, con un resumen propio. La página es la del libro impreso; el texto oficial está en el manual. */
const e = (tipo, enfoques, n = 1, situacion = "", x = {}) => ({ tipo, enfoques: enfoques ? enfoques.split(" ") : [], n, situacion, simbolo: "", solo: "", oReaccion: false, menosDanado: 0, ...x });
const c = (enfoque, simbolo, n, s) => e("convertir", enfoque, n, s, { simbolo }), g = (enfoques, simbolo, s) => e("gastar", enfoques, 2, s, { simbolo });
const A = "accion", S = "sigilo", I = "ingenio", O = "social";
export const HABILIDADES = [
  ["Agilidad", 193, [e("incremento", S, 1, "en una infiltración")]], ["Alerta", 193, [e("repetir", "", 2, "", { solo: "reaccion" })]], ["Asesinato", 193, [c(S, I, 2, "para matar")]], ["Astucia", 193, [e("incremento", I, 1, "al manipular")]],
  ["Cara de póker", 193, [e("incremento", O, 1, "al engañar")]], ["Compañero animal", 193, [e("repetir", `${A} ${S}`, 1)], "Compartes los sentidos de tu animal y lo guías; puede pelear a tu lado o distraer."], ["Determinación", 193, [c(I, A, 1, "")]],
  ["Encanto", 194, [e("enlace", O, 1, "al seducir"), g(O, I, "averiguas algo de alguien o de algo presente")]], ["Entrenamiento de la Hermandad", 194, [e("credo", "", 1, "con un arma oculta")]], ["Esconderse a plena vista", 194, [c(S, O, 1, "")]],
  ["Freerunning", 194, [e("enlace", A, 1, "al moverte con parkour"), g(A, S, "te pierden de vista")]], ["Hipnótico", 194, [c(O, S, 1, "")]], ["Intimidación", 194, [c(O, A, 2, "al intimidar")]], ["Luchador nato", 194, [e("incremento", A, 1, "en combate")]],
  ["Movimientos engañosos", 195, [c(A, O, 2, "con engaños")]], ["Movimientos estratégicos", 195, [c(A, I, 1, "")]], ["Perspicacia", 195, [c(I, S, 2, "al investigar")]], ["Prestidigitación", 195, [e("enlace", S, 1, "al robar o esconder algo pequeño"), g(`${A} ${O}`, S, "le quitas algo pequeño a alguien presente")]],
  ["Sentidos de águila", 195, [], "Percibes a tu objetivo por su pulso y te adelantas a él. Si lo matas, ves sus recuerdos."], ["Visión de águila", 195, [c("", I, 1, "")], "Distingues de cerca a amigos, rivales, objetivos y pistas."], ["Zapador", 195, [e("enlace", I, 1, "al sabotear una máquina"), g(`${A} ${S}`, I, "montas un señuelo o una distracción")]]
];
const M = "Manual del Ánimus", L = "El Legado de la Hermandad", F = "La Forja de la Historia", pelea = "contra tus enemigos", cura = e("curar", "", 1);
export const FRAGMENTOS = [
  ["Manzana 2", M, 198, "fragmento", "Influir en mentes, ilusiones, hologramas sólidos, invisibilidad", [e("enlace", I, 1)]], ["Manzana 4", M, 198, "fragmento", "Influir en mentes, ilusiones", []], ["Manzana 7", M, 198, "fragmento", "Influir en mentes, ilusiones, invisibilidad", []],
  ["Cetro de Alejandro Magno", M, 197, "fragmento", "Influir en mentes, ilusiones, invisibilidad; con la Manzana 2, abre la bóveda de Siwa", []], ["Espada del Edén n.º 1", M, 197, "fragmento", "Infundir miedo, ecolocalizar, rayos de energía", []],
  ["Durendal", M, 197, "fragmento", "", [e("incremento", A, 2, pelea, { menosDanado: 1 })]], ["Harpē de Perseo", M, 197, "fragmento", "Rayos de energía, escudo de fuerza, teletransporte", []],
  ["Sudario del Edén n.º 2", M, 198, "fragmento", "Regenerar heridas, fuerza excepcional", [cura, e("incremento", A, 1, "en una pelea", { oReaccion: true })]],
  ["Espada de Damocles", L, 41, "fragmento", "Rayos de energía, escudo de fuerza", [e("incremento", A, 2, pelea)]],
  ["Sudario del Edén n.º desconocido 1", L, 64, "fragmento", "Regenerar heridas; dos voces discuten en tu cabeza y pueden poseerte", [cura, e("incremento", A, 1, "cuerpo a cuerpo", { oReaccion: true }), e("exige", `${O} ${I}`, 1), e("impide", `${O} ${I}`, 1)]],
  ["Espada del Edén 2", L, 77, "fragmento", "Rayos de energía, teletransporte corto", [e("incremento", O, 1, "con la espada en la mano")]], ["Anillo del Edén pirata", L, 109, "fragmento", "Escudo de fuerza", []],
  ["Diamante de la Esperanza", L, 133, "fragmento", "Poderes desconocidos; se le atribuye una maldición", []], ["Égida de Minerva", L, 143, "fragmento", "", [e("incremento", S, 1)]],
  ["Espada de Marte", F, 171, "fragmento", "Infundir miedo o asombro, rayos de energía; con 2 incrementos, ciega a un rival el resto de la secuencia", [e("incremento", A, 1, pelea)]],
  ["Anillo de la Sangre", F, 172, "fragmento", "Aspecto de vampiro, influir en mentes; la cura exige beber sangre humana", [cura, c(A, O, 2, "")]], ["Anillo de la Arena", F, 172, "fragmento", "Aspecto de momia, ilusiones, infundir horror", [c(A, S, 1, "")]],
  ["Anillo de la Luna", F, 173, "fragmento", "Aspecto de hombre lobo, percepción aumentada", [e("repetir", "", 2, "", { solo: "reaccion" }), e("incremento", A, 1, "al luchar o moverte con parkour")]],
  ["Esquirla del Edén", F, 173, "esquirla", "Un solo poder de otro Fragmento, a elección de quien dirige", []],
  ["Premio de Medusa", M, 187, "reliquia", "Sella el portal a la Atlántida y transforma a quien lo usa", []], ["Disco de profecía", M, 187, "reliquia", "Guarda un mensaje; necesita sus dos mitades y un amuleto", []], ["Caja precursora", M, 188, "reliquia", "Activa otros Fragmentos y descifra textos", []], ["Sello mnemónico", M, 186, "reliquia", "Conserva recuerdos grabados", []]
];
/** Personajes de muestra, inventados para este sistema. */
export const EJEMPLOS = [
  { name: "Lucía Ferrándiz", type: "descendiente", system: { identidad: "Restauradora de archivos sonoros", edad: "34", cita: "Todo ruido esconde una voz.", rasgos: ["Oído absoluto", "Escaladora de rocódromo"], desventaja: "Curiosidad", idiomas: "Español, inglés, francés", d: [3, 2, 2, 3], exp: 0 }, objetos: ["Auriculares de estudio", "Magnetófono de su abuela", "Ganzúas", "Linterna frontal"] },
  { name: "Teodoro Quiroga", type: "descendiente", system: { identidad: "Conductor de ambulancias de noche", edad: "41", cita: "Agárrate y no mires el cuentakilómetros.", rasgos: ["Sangre fría", "Conoce cada atajo"], desventaja: "Insomnio", idiomas: "Español, portugués", d: [1, 3, 3, 3], exp: 2, baja: "sigilo" }, habilidades: ["Alerta"], objetos: ["Llaves de la ambulancia", "Botiquín gastado", "Radio de emergencias"] },
  { name: "Bastiana de Lerma", type: "testigo", system: { identidad: "Copista que pasa mensajes en los márgenes", epoca: "renacimiento", cita: "La tinta también corta.", rasgos: ["Memoria prodigiosa", "Manos rápidas"], desventaja: "Orgullo", idiomas: "Castellano, latín, toscano", d: [3, 2, 1, 2] }, objetos: ["Cortaplumas", "Libro hueco", "Tintero", "Capa parda", "Sello falsificado", "Bolsa de florines"] },
  { name: "Ulf Mano de Brea", type: "testigo", system: { identidad: "Calafate y remero", epoca: "vikinga", cita: "El mar no perdona, pero avisa.", rasgos: ["Incansable", "Nadador"], desventaja: "Rencor", idiomas: "Nórdico", d: [1, 2, 3, 2] }, objetos: ["Hacha de astillero", "Cuerda embreada", "Cuchillo", "Cuerno", "Manta", "Sebo"] }
];
/** Pantalla de quien dirige: recordatorio propio con páginas. */
export const PANTALLA = [
  ["Pruebas", [["Tira 6 dados. Cuenta los del símbolo del enfoque: son enlaces.", 96], ["Hay éxito si los enlaces igualan la dificultad.", 100], ["Cada rasgo u objeto característico activado vuelve enlace un Credo.", 108], ["Cada 2 enlaces de más dan un incremento gratuito.", 105], ["Cada incremento pedido suma 1 a la dificultad.", 104], ["Después de tirar se pueden lanzar dados adicionales, todos a la vez.", 112]]],
  ["Daños y contratiempos", [["Fallar daña ese enfoque; si ya lo estaba, se elige otro.", 101], ["Con cuatro daños, otro fallo deja impedido.", 101], ["Hay contratiempo con algún Abstergo en un enfoque dañado o en una reacción, se acierte o no.", 102], ["1 o 2 Abstergo: menor. 3 o más: grave.", 102], ["Descansar en lugar seguro quita los daños que decidas.", 101]]],
  ["Niveles", [["Sincronía inicial: 6 menos el número de objetivos clave.", 116], ["Sangrado inicial: el nivel de EXP.", 118], ["Cada objetivo clave cumplido sube un nivel a toda la dotación.", 150], ["Fallarlo en una simulación quita uno.", 150], ["Las habilidades se abren al 25, 55 y 85 %.", 114], ["La EXP baja una dificultad al 40, 70 y 100 %.", 119]]],
  ["Una vez por secuencia", [["La cita recupera un dado gastado.", 107], ["La desventaja avanza un nivel.", 108]]]
];
