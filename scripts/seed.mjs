// Données de démonstration : un professeur, 2 matières, 25 élèves et leurs résultats.
// Sans effet si le compte de démo existe déjà.
import postgres from "postgres";
import bcrypt from "bcryptjs";
import { randomInt } from "node:crypto";

const sql = postgres(process.env.DATABASE_URL, { max: 1, onnotice: () => {} });

const TEACHER = { username: "Mme Karima", email: "prof@pensa.app", password: "Pensa2026!" };
const STUDENT_PASSWORD = "Eleve2026!";
const STUDENTS = [
  "Yanis", "Sara", "Adam", "Lina", "Rayan", "Inès", "Nassim", "Maya", "Ilyes", "Amira",
  "Lucas", "Chloé", "Mehdi", "Léa", "Samir", "Emma", "Karim", "Jade", "Sofiane", "Nour",
  "Hugo", "Yasmine", "Omar", "Manon", "Bilal",
];

const [exists] = await sql`select id from users where lower(email) = ${TEACHER.email}`;
if (exists) {
  console.log("Données de démo déjà présentes : rien à faire.");
  await sql.end();
  process.exit(0);
}

// Générateur pseudo-aléatoire stable pour avoir toujours les mêmes données.
let seed = 42;
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);

const teacherHash = await bcrypt.hash(TEACHER.password, 12);
const studentHash = await bcrypt.hash(STUDENT_PASSWORD, 12);

await sql.begin(async (tx) => {
  const [teacher] = await tx`
    insert into users (username, email, password_hash, role)
    values (${TEACHER.username}, ${TEACHER.email}, ${teacherHash}, 'teacher') returning id`;

  const students = [];
  for (const name of STUDENTS) {
    const email = `${name.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()}@eleve.pensa.app`;
    const [s] = await tx`
      insert into users (username, email, password_hash, role)
      values (${name}, ${email}, ${studentHash}, 'student') returning id, username`;
    students.push(s);
  }

  const code = (p) => `${p}-${Array.from({ length: 6 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[randomInt(32)]).join("")}`;

  // Code court pour les graphiques (ex. MAT482), différent du code d'invitation
  const short = (p) => `${p}${randomInt(100, 1000)}`;

  // Niveaux et classes : Niveau -> Classe -> Matière
  const [college] = await tx`insert into levels (teacher_id, kind) values (${teacher.id}, 'college') returning id`;
  const [lycee] = await tx`insert into levels (teacher_id, kind) values (${teacher.id}, 'lycee') returning id`;
  const [classe3B] = await tx`
    insert into classes (teacher_id, level_id, name, section) values (${teacher.id}, ${college.id}, '3ème année collège', 'B') returning id`;
  await tx`insert into classes (teacher_id, level_id, name, section) values (${teacher.id}, ${college.id}, '2ème année collège', 'A')`;
  await tx`insert into classes (teacher_id, level_id, name, section) values (${teacher.id}, ${lycee.id}, 'Tronc commun', null)`;

  const [maths] = await tx`
    insert into subjects (teacher_id, class_id, name, level, description, color, code, short_code)
    values (${teacher.id}, ${classe3B.id}, 'Mathématiques', '3ème année collège B', 'Équations, fonctions et géométrie. Objectif : brevet !', '#2563EB', ${code("MAT")}, ${short("MAT")})
    returning id`;
  const [physique] = await tx`
    insert into subjects (teacher_id, class_id, name, level, description, color, code, short_code)
    values (${teacher.id}, ${classe3B.id}, 'Physique-Chimie', '3ème année collège B', 'Électricité, mécanique et transformations chimiques.', '#0F1B3D', ${code("PHY")}, ${short("PHY")})
    returning id`;

  for (const s of students) {
    await tx`insert into enrollments (subject_id, student_id) values (${maths.id}, ${s.id})`;
  }
  for (const s of students.slice(0, 18)) {
    await tx`insert into enrollments (subject_id, student_id) values (${physique.id}, ${s.id})`;
  }

  const [equations] = await tx`
    insert into chapters (subject_id, title, description, position)
    values (${maths.id}, 'Chapitre 1 — Les équations', 'Résoudre une équation du premier degré.', 1)
    returning id`;
  await tx`
    insert into chapters (subject_id, title, description, position)
    values (${maths.id}, 'Chapitre 2 — Les fonctions', 'Lire et tracer une fonction affine.', 2)`;
  const [electricite] = await tx`
    insert into chapters (subject_id, title, description, position)
    values (${physique.id}, 'Chapitre 1 — L''électricité', 'Circuits, tension et intensité.', 1)
    returning id`;

  await tx`
    insert into resources (subject_id, chapter_id, title, description, kind, url) values
    (${maths.id}, ${equations.id}, 'Vidéo : résoudre une équation du 1er degré', 'À regarder avant le devoir.', 'link', 'https://fr.khanacademy.org/math/algebra'),
    (${maths.id}, ${equations.id}, 'Exercices interactifs sur les équations', null, 'link', 'https://www.geogebra.org/'),
    (${physique.id}, ${electricite.id}, 'Simulation : circuits électriques', 'Construis ton premier circuit.', 'link', 'https://phet.colorado.edu/fr/')`;

  const [devoir] = await tx`
    insert into assignments (subject_id, title, instructions, due_at, max_hints)
    values (${maths.id}, 'Équations du premier degré', 'Faites les 5 exercices. Utilisez les indices si vous bloquez !', now() + interval '3 days', 3)
    returning id`;
  const exercises = [
    ["Trouve x : 2x + 5 = 13", "x = 4"],
    ["Trouve x : 3x - 7 = 11", "x = 6"],
    ["Trouve x : 5x + 2 = 3x + 10", "x = 4"],
    ["Trouve x : 4(x - 1) = 12", "x = 4"],
    ["Trouve x : x/2 + 3 = 7", "x = 8"],
  ];
  const exIds = [];
  for (const [i, [statement, answer]] of exercises.entries()) {
    const [e] = await tx`
      insert into exercises (assignment_id, position, statement, expected_answer)
      values (${devoir.id}, ${i + 1}, ${statement}, ${answer}) returning id`;
    exIds.push(e.id);
  }

  const [devoirPhy] = await tx`
    insert into assignments (subject_id, title, instructions, max_hints)
    values (${physique.id}, 'Loi d''Ohm', 'Calculez U, R ou I. Pensez aux unités.', 2) returning id`;
  const phyEx = [];
  for (const [i, [statement, answer]] of [
    ["Une résistance de 10 Ω est traversée par 0,5 A. Calcule U.", "U = 5 V"],
    ["U = 12 V et I = 0,2 A. Calcule R.", "R = 60 Ω"],
    ["U = 9 V et R = 45 Ω. Calcule I.", "I = 0,2 A"],
  ].entries()) {
    const [e] = await tx`
      insert into exercises (assignment_id, position, statement, expected_answer)
      values (${devoirPhy.id}, ${i + 1}, ${statement}, ${answer}) returning id`;
    phyEx.push(e.id);
  }

  // Profils : qui se trompe de signe, qui a besoin d'aide, qui est autonome.
  const signErrors = new Set([
    "Yanis", "Adam", "Lina", "Rayan", "Inès", "Nassim", "Ilyes", "Amira",
    "Chloé", "Mehdi", "Léa", "Samir", "Emma", "Karim", "Jade", "Hugo",
  ]); // 16 élèves sur 25 = 64 %
  const struggling = new Set(["Adam", "Lina"]);
  const autonomous = new Set(["Sara", "Maya", "Lucas"]);

  for (const s of students) {
    for (const [i, exId] of exIds.entries()) {
      let correct = true, hints = 0, tag = null;
      if (autonomous.has(s.username)) {
        hints = rand() < 0.1 ? 1 : 0;
      } else if (struggling.has(s.username)) {
        hints = 3;
        correct = rand() < 0.35;
        tag = i % 2 === 0 ? "Changement de signe en passant de l'autre côté du =" : "Division par le coefficient de x";
      } else {
        hints = Math.floor(rand() * 3);
        if (signErrors.has(s.username) && (i === 0 || i === 2)) {
          tag = "Changement de signe en passant de l'autre côté du =";
          hints = Math.max(hints, 1);
        } else if (i === 3 && rand() < 0.35) {
          tag = "Oubli de développer les parenthèses";
          hints = Math.max(hints, 1);
        } else if (i === 4 && rand() < 0.25) {
          tag = "Division par le coefficient de x";
        }
        correct = tag ? rand() < 0.6 : rand() < 0.95;
      }
      await tx`
        insert into attempts (exercise_id, assignment_id, subject_id, student_id, is_correct, hints_used, error_tag, created_at)
        values (${exId}, ${devoir.id}, ${maths.id}, ${s.id}, ${correct}, ${hints}, ${tag}, now() - (${Math.floor(rand() * 48)} || ' hours')::interval)`;
    }
  }

  for (const s of students.slice(0, 14)) {
    for (const [i, exId] of phyEx.entries()) {
      const unitError = rand() < 0.4 && i !== 0;
      await tx`
        insert into attempts (exercise_id, assignment_id, subject_id, student_id, is_correct, hints_used, error_tag)
        values (${exId}, ${devoirPhy.id}, ${physique.id}, ${s.id}, ${!unitError || rand() < 0.5}, ${unitError ? 2 : Math.floor(rand() * 2)},
                ${unitError ? (i === 1 ? "Confusion entre R = U/I et R = U×I" : "Oubli de convertir les unités (mA → A)") : null})`;
    }
  }

  // Les élèves qui ont fait tous les exercices d'un devoir l'ont rendu
  await tx`
    insert into submissions (assignment_id, student_id, submitted_at)
    select t.assignment_id, t.student_id, max(t.created_at)
    from attempts t
    group by t.assignment_id, t.student_id
    having count(distinct t.exercise_id) >= (select count(*) from exercises x where x.assignment_id = t.assignment_id)
    on conflict do nothing`;
});

console.log("✓ Données de démo créées");
console.log(`  Professeur : ${TEACHER.email} / ${TEACHER.password}`);
console.log(`  Élèves     : yanis@eleve.pensa.app (et les autres) / ${STUDENT_PASSWORD}`);
await sql.end();
