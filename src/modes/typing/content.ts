/**
 * Textos del modo Mecanografía.
 *
 * Cada texto es un objeto con `titulo` y `contenido`; el contenido es lo
 * que la persona debe escribir. Español LATAM, con acentos y Ñ reales.
 * Todo el contenido es local: sin red, sin CDN.
 */
export interface TypingText {
  id: string;
  titulo: string;
  contenido: string;
}

export const TYPING_TEXTS: readonly TypingText[] = [
  {
    id: "kinkel",
    titulo: "El pingüino Kinkel",
    contenido:
      "Había una vez un pingüino llamado Kinkel que soñaba con escribir todas las historias del mundo.",
  },
  {
    id: "tigres",
    titulo: "Tres tristes tigres",
    contenido:
      "Tres tristes tigres tragaban trigo en un trigal mientras el sol brillaba sobre la colina.",
  },
  {
    id: "tabla-1",
    titulo: "Tabla periódica I",
    contenido:
      "Hidrógeno, helio, litio, berilio, boro, carbono, nitrógeno, oxígeno y flúor.",
  },
  {
    id: "tabla-2",
    titulo: "Tabla periódica II",
    contenido:
      "Neón, sodio, magnesio, aluminio, silicio, fósforo, azufre, cloro y argón.",
  },
  {
    id: "sistema-solar",
    titulo: "El sistema solar",
    contenido:
      "Mercurio, Venus, Tierra, Marte, Júpiter, Saturno, Urano y Neptuno giran alrededor del Sol.",
  },
  {
    id: "pablito",
    titulo: "El clavo de Pablito",
    contenido:
      "Pablito clavó un clavito, ¿qué clavito clavó Pablito?",
  },
  {
    id: "mariposa",
    titulo: "La mariposa",
    contenido:
      "La mariposa azul revolotea entre las flores del jardín mientras cae la tarde.",
  },
  {
    id: "mar",
    titulo: "El mar",
    contenido:
      "Las olas del mar golpean suavemente la arena dorada de la playa al amanecer.",
  },
  {
    id: "selva",
    titulo: "Animales de la selva",
    contenido:
      "El jaguar, el tucán, la anaconda y el perezoso viven en la selva amazónica.",
  },
  {
    id: "cuerpo",
    titulo: "El cuerpo humano",
    contenido:
      "El corazón bombea sangre a todo el cuerpo y los pulmones la llenan de oxígeno.",
  },
  {
    id: "golondrinas",
    titulo: "Golondrinas",
    contenido:
      "Volverán las oscuras golondrinas en tu balcón sus nidos a colgar.",
  },
  {
    id: "derechos",
    titulo: "Los derechos del niño",
    contenido:
      "Todos los niños tienen derecho a jugar, aprender y vivir en un mundo feliz.",
  },
  {
    id: "receta",
    titulo: "La receta",
    contenido:
      "Mezcla la harina con el azúcar, agrega los huevos y bate hasta obtener una masa suave.",
  },
  {
    id: "espacio",
    titulo: "La luz del Sol",
    contenido:
      "La luz del Sol tarda ocho minutos en llegar a la Tierra y viaja a gran velocidad.",
  },
  {
    id: "computadora",
    titulo: "La computadora",
    contenido:
      "El teclado, el ratón y la pantalla son partes de la computadora que usamos a diario.",
  },
  {
    id: "amazonas",
    titulo: "El río Amazonas",
    contenido:
      "El río Amazonas es el más caudaloso del planeta y atraviesa varios países de Sudamérica.",
  },
  {
    id: "san-roque",
    titulo: "El perro de San Roque",
    contenido:
      "El perro de San Roque no tiene rabo porque Ramón Ramírez se lo ha cortado.",
  },
  {
    id: "arcoiris",
    titulo: "El arcoíris",
    contenido:
      "Cuando la lluvia termina y sale el sol, aparece un arcoíris con siete colores en el cielo.",
  },
  {
    id: "frutas",
    titulo: "Frutas tropicales",
    contenido:
      "Mango, piña, guayaba, papaya y maracuyá son frutas tropicales llenas de vitaminas.",
  },
  {
    id: "maestro",
    titulo: "El maestro",
    contenido:
      "El maestro abrió el libro y leyó una historia que hizo volar la imaginación de sus alumnos.",
  },
];

export const TEXT_BY_ID: ReadonlyMap<string, TypingText> = new Map(
  TYPING_TEXTS.map((text) => [text.id, text]),
);

/** Textos A1 en inglés. Solo caracteres producibles por el layout en-US. */
export const EN_TEXTS: readonly TypingText[] = [
  { id: "en-hello", titulo: "Hello", contenido: "Hello, my name is Anna." },
  { id: "en-colors", titulo: "Colors", contenido: "The sky is blue and the sun is yellow." },
  { id: "en-animals", titulo: "Animals", contenido: "I have a cat and a dog." },
  { id: "en-family", titulo: "My family", contenido: "My mother is a teacher and my father is a doctor." },
  { id: "en-food", titulo: "Food", contenido: "I like bread, cheese and apples." },
  { id: "en-school", titulo: "At school", contenido: "The students read books in the classroom." },
  { id: "en-numbers", titulo: "Numbers", contenido: "One, two, three, four, five, six, seven." },
  { id: "en-days", titulo: "Days of the week", contenido: "Monday, Tuesday, Wednesday, Thursday, Friday." },
  { id: "en-weather", titulo: "The weather", contenido: "It is raining today, but tomorrow will be sunny." },
  { id: "en-body", titulo: "My body", contenido: "I have two eyes, one nose and two ears." },
  { id: "en-house", titulo: "My house", contenido: "The kitchen is big and the bedroom is small." },
  { id: "en-clothes", titulo: "Clothes", contenido: "She wears a red dress and black shoes." },
  { id: "en-hobbies", titulo: "Hobbies", contenido: "I play football and I listen to music." },
  { id: "en-city", titulo: "The city", contenido: "The bus goes to the city center every morning." },
  { id: "en-alphabet", titulo: "The alphabet", contenido: "A, B, C, D, E, F, G, H, I, J, K, L, M, N." },
];

/** Textos A1 en portugués brasileño (ABNT2: ç, ã, õ, acentos agudos). */
export const PT_TEXTS: readonly TypingText[] = [
  { id: "pt-ola", titulo: "Olá", contenido: "Olá, meu nome é Ana." },
  { id: "pt-cores", titulo: "Cores", contenido: "O céu é azul e o sol é amarelo." },
  { id: "pt-animais", titulo: "Animais", contenido: "Eu tenho um gato e um cachorro." },
  { id: "pt-familia", titulo: "Minha família", contenido: "Minha mãe é professora e meu pai é médico." },
  { id: "pt-comida", titulo: "Comida", contenido: "Eu gosto de pão, queijo e maçã." },
  { id: "pt-escola", titulo: "Na escola", contenido: "Os alunos leem livros na sala de aula." },
  { id: "pt-numeros", titulo: "Números", contenido: "Um, dois, três, quatro, cinco, seis, sete." },
  { id: "pt-dias", titulo: "Dias da semana", contenido: "Segunda, terça, quarta, quinta e sexta." },
  { id: "pt-tempo", titulo: "O tempo", contenido: "Hoje está chovendo, mas amanhã vai estar ensolarado." },
  { id: "pt-corpo", titulo: "Meu corpo", contenido: "Eu tenho dois olhos, um nariz e duas orelhas." },
  { id: "pt-casa", titulo: "Minha casa", contenido: "A cozinha é grande e o quarto é pequeno." },
  { id: "pt-roupas", titulo: "Roupas", contenido: "Ela veste um vestido vermelho e sapatos pretos." },
  { id: "pt-esportes", titulo: "Esportes", contenido: "Eu jogo futebol e escuto música." },
  { id: "pt-cidade", titulo: "A cidade", contenido: "O carro vai para o centro da cidade toda manhã." },
  { id: "pt-alfabeto", titulo: "O alfabeto", contenido: "A, B, C, Ç, D, E, F, G, H, I, J, K, L, M, N." },
];

export const TEXTS_BY_LANG = {
  "es-419": TYPING_TEXTS,
  en: EN_TEXTS,
  "pt-BR": PT_TEXTS,
} as const;

export type ContentLang = keyof typeof TEXTS_BY_LANG;

export function textsForLang(lang: string): readonly TypingText[] {
  return TEXTS_BY_LANG[lang as ContentLang] ?? TYPING_TEXTS;
}

export function textMapForLang(lang: string): ReadonlyMap<string, TypingText> {
  return new Map(textsForLang(lang).map((text) => [text.id, text]));
}

export function isTextIdForLang(lang: string, id: string): boolean {
  return textsForLang(lang).some((text) => text.id === id);
}
