import { eq } from "drizzle-orm";
import { db, schema } from "../src/db";
import { hashPassword } from "../src/lib/auth-core";

const DEMO_EMAIL = "demo@quizz.local";
const DEMO_PASSWORD = "quizzdemo";

type Q = {
  text: string;
  timeLimit?: number;
  points?: "standard" | "double" | "none";
  choices: [string, boolean][];
};

const QUIZZES: { title: string; description: string; questions: Q[] }[] = [
  {
    title: "Capitales du monde",
    description: "Saurez-vous retrouver la capitale de ces pays ?",
    questions: [
      {
        text: "Quelle est la capitale de l'Australie ?",
        choices: [
          ["Sydney", false],
          ["Canberra", true],
          ["Melbourne", false],
          ["Perth", false],
        ],
      },
      {
        text: "Quelle est la capitale du Canada ?",
        choices: [
          ["Toronto", false],
          ["Montréal", false],
          ["Ottawa", true],
          ["Vancouver", false],
        ],
      },
      {
        text: "Quelle est la capitale du Brésil ?",
        timeLimit: 10,
        choices: [
          ["Brasilia", true],
          ["Rio de Janeiro", false],
          ["São Paulo", false],
          ["Salvador", false],
        ],
      },
      {
        text: "Berne est la capitale de la Suisse.",
        choices: [
          ["Vrai", true],
          ["Faux", false],
        ],
      },
      {
        text: "Quelle est la capitale du Japon ?",
        points: "double",
        choices: [
          ["Kyoto", false],
          ["Osaka", false],
          ["Tokyo", true],
          ["Nagoya", false],
        ],
      },
    ],
  },
  {
    title: "Culture scientifique",
    description: "Quelques questions de sciences pour tous les niveaux.",
    questions: [
      {
        text: "Quelle planète est la plus proche du Soleil ?",
        choices: [
          ["Vénus", false],
          ["Mercure", true],
          ["Mars", false],
          ["Terre", false],
        ],
      },
      {
        text: "Quel est le symbole chimique de l'or ?",
        choices: [
          ["Or", false],
          ["Ag", false],
          ["Au", true],
          ["Go", false],
        ],
      },
      {
        text: "Combien d'os compte le corps humain adulte ?",
        timeLimit: 30,
        choices: [
          ["186", false],
          ["206", true],
          ["226", false],
          ["306", false],
        ],
      },
      {
        text: "L'eau bout à 100 °C au niveau de la mer.",
        timeLimit: 10,
        choices: [
          ["Vrai", true],
          ["Faux", false],
        ],
      },
      {
        text: "Question d'échauffement : combien font 2 + 2 ?",
        points: "none",
        timeLimit: 5,
        choices: [
          ["3", false],
          ["4", true],
          ["5", false],
          ["22", false],
        ],
      },
    ],
  },
];

async function main() {
  let user = await db.query.users.findFirst({ where: eq(schema.users.email, DEMO_EMAIL) });
  if (!user) {
    [user] = await db
      .insert(schema.users)
      .values({ email: DEMO_EMAIL, name: "Démo", passwordHash: await hashPassword(DEMO_PASSWORD) })
      .returning();
  }
  for (const quiz of QUIZZES) {
    const exists = await db.query.quizzes.findFirst({
      where: eq(schema.quizzes.title, quiz.title),
    });
    if (exists) continue;
    const [row] = await db
      .insert(schema.quizzes)
      .values({
        ownerId: user.id,
        title: quiz.title,
        description: quiz.description,
        isPublic: true,
      })
      .returning();
    for (const [position, q] of quiz.questions.entries()) {
      const [question] = await db
        .insert(schema.questions)
        .values({
          quizId: row.id,
          position,
          text: q.text,
          timeLimit: q.timeLimit ?? 20,
          points: q.points ?? "standard",
        })
        .returning();
      await db.insert(schema.choices).values(
        q.choices.map(([text, isCorrect], i) => ({
          questionId: question.id,
          position: i,
          text,
          isCorrect,
        })),
      );
    }
  }
  console.log(`Seed terminé. Compte démo : ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
