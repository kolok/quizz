const ADJECTIVES = [
  "Agile",
  "Brave",
  "Calme",
  "Drôle",
  "Éclair",
  "Futé",
  "Génial",
  "Héroïque",
  "Joyeux",
  "Malin",
  "Noble",
  "Rapide",
  "Rusé",
  "Sage",
  "Super",
  "Turbo",
  "Vif",
  "Zen",
  "Cosmique",
  "Mystique",
];
const ANIMALS = [
  "Panda",
  "Renard",
  "Hibou",
  "Koala",
  "Lynx",
  "Dauphin",
  "Faucon",
  "Loutre",
  "Tigre",
  "Lama",
  "Castor",
  "Pingouin",
  "Gecko",
  "Bison",
  "Colibri",
  "Phoque",
  "Yack",
  "Zèbre",
  "Écureuil",
  "Ours",
];

function pick<T>(list: T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

export function generateNickname(taken: Set<string>): string {
  for (let i = 0; i < 50; i++) {
    const name = `${pick(ADJECTIVES)} ${pick(ANIMALS)}`;
    if (!taken.has(name.toLowerCase())) return name;
  }
  let n = 2;
  const base = `${pick(ADJECTIVES)} ${pick(ANIMALS)}`;
  while (taken.has(`${base} ${n}`.toLowerCase())) n++;
  return `${base} ${n}`;
}
