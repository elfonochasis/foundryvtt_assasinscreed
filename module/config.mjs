/** Datos fijos del juego. Las páginas son del Manual del Ánimus salvo que se diga otra cosa. */
export const ID = "assasinscreed", RUTA = `systems/${ID}`;
export const ENFOQUES = ["accion", "sigilo", "ingenio", "social"];
/** Cara del dado (96): 1 Abstergo, 2-5 enfoques, 6 Credo. */
export const CARAS = ["", "abstergo", "accion", "sigilo", "ingenio", "social", "credo"];
/** Letra del dado de enlaces en las fórmulas: 6da. */
export const DADO = "a";
export const ICONOS = { abstergo: "broken-pottery", accion: "fist", sigilo: "domino-mask", ingenio: "eye-target", social: "conversation", credo: "linked-rings" };
/** Carpeta con los símbolos sacados del PDF de quien dirige, o "" si no se han importado o no se quieren. */
export const delManual = () => { const s = globalThis.game?.settings; return s?.get(ID, "simbolosManual") ? s.get(ID, "carpetaDados") : ""; };
export const rutaDados = () => delManual() || `${RUTA}/assets/dados`;
export const icono = n => { const m = CARAS.indexOf(n) > 0 && delManual(); return m ? `${m}/${n}-simbolo.webp` : `${RUTA}/assets/iconos/${ICONOS[n] ?? n}.svg`; };
/** Niveles de sincronía, sangrado y EXP (110). */
export const PASOS = [25, 40, 55, 70, 85, 100];
/** Nivel que abre cada espacio de habilidad (114, 116). */
export const ESPACIOS = [1, 3, 5];
/** Repartos de dificultad al crear (79, 147), siempre de mayor a menor. */
export const REPARTOS = { descendiente: ["3322", "3331"], testigo: ["3311", "3221", "2222"] };
/** Marcos temporales de los tres libros, con su lámina. */
export const EPOCAS = ["actual", "monarquia", "grecia", "egipto", "vikinga", "bagdad", "levante", "renacimiento", "ming", "pirateria", "independencia", "revolucion", "industrial", "granguerra", "segundaguerra"];
export const lamina = e => `${RUTA}/assets/epocas/${EPOCAS.includes(e) ? e : "actual"}.webp`;
export const TIPOS_EFECTO = ["enlace", "convertir", "credo", "incremento", "exige", "repetir", "gastar", "curar", "impide"];
