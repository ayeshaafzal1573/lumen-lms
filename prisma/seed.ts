import "dotenv/config";
import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/prisma-client";
import { IMAGES, PORTRAITS } from "../src/lib/images";

/*
 * Demo data: 3 roles, 5 courses with real lesson content, assignments, quizzes, submissions,
 * grades, discussions and notifications — enough for every screen to look alive.
 * Every demo account uses the password "password123".
 */

const DAY = 86_400_000;
const daysFromNow = (d: number, hour = 23) => {
  const date = new Date(Date.now() + d * DAY);
  date.setHours(hour, 59, 0, 0);
  return date;
};

// Deterministic pseudo-random so every reseed produces the same demo.
let seed = 42;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

type LessonSeed = { title: string; type?: "TEXT" | "VIDEO"; videoUrl?: string; min?: number; content: string };
type QuizSeed = { title: string; description: string; dueIn?: number; questions: { prompt: string; options: string[]; correct: number; explain?: string }[] };
type CourseSeed = {
  slug: string;
  code: string;
  term: string;
  coverImage: string;
  schedule: [day: number, start: string, end: string, room: string][];
  title: string;
  summary: string;
  description: string;
  category: string;
  level: "BEGINNER" | "INTERMEDIATE" | "ADVANCED";
  coverColor: string;
  instructor: "omar" | "hina" | "sana";
  status?: "DRAFT" | "PUBLISHED";
  modules: { title: string; lessons: LessonSeed[] }[];
  assignments: { title: string; instructions: string; points: number; dueIn: number }[];
  quizzes: QuizSeed[];
};

const reading = (topic: string, points: string[], code?: string) =>
  `# ${topic}\n\nIn this lesson we look at **${topic.toLowerCase()}** and why it matters in practice.\n\n## Key ideas\n\n${points
    .map((p) => `- ${p}`)
    .join("\n")}\n${code ? `\n## Example\n\n\`\`\`\n${code}\n\`\`\`\n` : ""}\n> Tip: pause after each section and try the idea yourself before moving on.\n\n## Check your understanding\n\n1. Explain ${topic.toLowerCase()} in one sentence.\n2. Where have you seen this used in a real product?`;

const COURSES: CourseSeed[] = [
  {
    slug: "intro-to-python",
    code: "CS101",
    term: "Fall 2026",
    coverImage: IMAGES.coding,
    schedule: [[0, "09:00", "10:30", "Lab 2"], [2, "09:00", "10:30", "Lab 2"], [4, "11:00", "12:00", "Hall A"]],
    title: "Introduction to Python Programming",
    summary: "Learn to think like a programmer and write real Python — from variables to functions and files.",
    description:
      "Python is the most popular first language for a reason: it reads like English and powers everything from web apps to AI.\n\n## What you'll learn\n\n- Write and run Python scripts\n- Use variables, conditionals and loops\n- Organise code with functions\n- Work with lists, dictionaries and files\n\nNo prior experience needed — just curiosity.",
    category: "Computer Science",
    level: "BEGINNER",
    coverColor: "mint",
    instructor: "omar",
    modules: [
      {
        title: "Getting started",
        lessons: [
          { title: "Welcome & how this course works", type: "VIDEO", videoUrl: "https://www.youtube.com/watch?v=kqtD5dpn9C8", min: 8, content: "Welcome! Watch the video, then read the course overview below.\n\n## How to succeed\n\n- Complete lessons in order\n- Do every exercise — **typing code beats reading code**\n- Ask questions in the Discussions tab" },
          { title: "Installing Python and VS Code", min: 15, content: reading("Installing Python", ["Download Python 3.12+ from python.org", "Install VS Code and the Python extension", "Run your first script from the terminal"], 'print("Hello, Lumen!")') },
          { title: "Variables and data types", min: 20, content: reading("Variables and data types", ["A variable is a name bound to a value", "Core types: `int`, `float`, `str`, `bool`", "Use `type()` to inspect a value"], 'name = "Sara"\nage = 21\nprint(f"{name} is {age}")') },
        ],
      },
      {
        title: "Control flow",
        lessons: [
          { title: "Making decisions with if/elif/else", min: 20, content: reading("Conditionals", ["Compare values with `==`, `<`, `>`", "Combine conditions with `and` / `or`", "Indentation defines blocks in Python"], "if score >= 90:\n    grade = 'A'\nelif score >= 80:\n    grade = 'B'\nelse:\n    grade = 'C'") },
          { title: "Loops: for and while", min: 25, content: reading("Loops", ["`for` iterates over a sequence", "`while` repeats until a condition is false", "`break` and `continue` control the loop"], "for i in range(1, 6):\n    print(i * i)") },
          { title: "Debugging like a pro", type: "VIDEO", videoUrl: "https://www.youtube.com/watch?v=5AYIe-3cD-s", min: 12, content: "Errors are information, not failure. In this video we read tracebacks and use the VS Code debugger." },
        ],
      },
      {
        title: "Functions and data",
        lessons: [
          { title: "Writing your own functions", min: 25, content: reading("Functions", ["Define with `def` and return values with `return`", "Parameters make functions reusable", "Keep functions small and well named"], "def area(w, h):\n    return w * h\n\nprint(area(3, 4))") },
          { title: "Lists and dictionaries", min: 25, content: reading("Lists and dictionaries", ["Lists keep ordered items", "Dictionaries map keys to values", "Comprehensions build collections concisely"], "squares = [n * n for n in range(5)]\nstudent = {'name': 'Ali', 'gpa': 3.6}") },
          { title: "Reading and writing files", min: 20, content: reading("File I/O", ["Open files with `with open(...)`", "Read lines, write text, append", "Always close files — `with` does it for you"], "with open('notes.txt', 'w') as f:\n    f.write('Learning Python!')") },
        ],
      },
    ],
    assignments: [
      { title: "Lab 1 — Temperature converter", instructions: "Write a program that asks for a temperature in Celsius and prints it in Fahrenheit and Kelvin.\n\n## Requirements\n\n- Use a function `c_to_f(c)`\n- Round output to 1 decimal place\n- Paste your code below and link a GitHub gist if you like", points: 50, dueIn: -6 },
      { title: "Lab 2 — Grade calculator", instructions: "Build a grade calculator that reads a list of scores and prints the average and letter grade.\n\nUse **loops** and **conditionals** from Module 2.", points: 100, dueIn: 3 },
      { title: "Mini-project — Personal budget tracker", instructions: "Create a command-line budget tracker that stores expenses in a file.\n\n- Add an expense\n- List expenses by category\n- Show the monthly total", points: 150, dueIn: 12 },
    ],
    quizzes: [
      {
        title: "Python basics check-in",
        description: "Five quick questions on variables, types and control flow.",
        dueIn: 5,
        questions: [
          { prompt: "What does `type(3.0)` return?", options: ["int", "float", "str", "decimal"], correct: 1, explain: "Any number with a decimal point is a float." },
          { prompt: "Which keyword defines a function?", options: ["func", "function", "def", "lambda"], correct: 2 },
          { prompt: "What is printed by `print(10 // 3)`?", options: ["3.33", "3", "4", "1"], correct: 1, explain: "`//` is floor division." },
          { prompt: "Which collection maps keys to values?", options: ["list", "tuple", "set", "dict"], correct: 3 },
          { prompt: "How many times does `for i in range(5)` loop?", options: ["4", "5", "6", "Forever"], correct: 1 },
        ],
      },
    ],
  },
  {
    slug: "data-structures-algorithms",
    code: "CS201",
    term: "Fall 2026",
    coverImage: IMAGES.codeDark,
    schedule: [[1, "10:00", "11:30", "Hall B"], [3, "10:00", "11:30", "Hall B"]],
    title: "Data Structures & Algorithms",
    summary: "Master the building blocks behind every efficient program — and ace your technical interviews.",
    description: "Go beyond syntax and learn how to reason about **performance**.\n\n- Big-O notation\n- Arrays, linked lists, stacks and queues\n- Trees, graphs and hashing\n- Sorting and searching",
    category: "Computer Science",
    level: "INTERMEDIATE",
    coverColor: "sky",
    instructor: "omar",
    modules: [
      { title: "Complexity", lessons: [
        { title: "Watch: algorithms in plain English", type: "VIDEO", videoUrl: "https://www.youtube.com/watch?v=8hly31xKli0", min: 25, content: "A friendly walkthrough of what an algorithm is and how we measure one. Watch the first 25 minutes, then continue." },
        { title: "Big-O notation", min: 30, content: reading("Big-O notation", ["Describes how runtime grows with input size", "Drop constants and lower-order terms", "Common classes: O(1), O(log n), O(n), O(n log n), O(n²)"]) },
        { title: "Analysing loops", min: 20, content: reading("Analysing loops", ["Nested loops multiply", "Halving the input gives log n", "Amortised cost averages over many operations"]) },
      ] },
      { title: "Linear structures", lessons: [
        { title: "Arrays vs linked lists", min: 25, content: reading("Arrays vs linked lists", ["Arrays give O(1) random access", "Linked lists give O(1) insertion at a known node", "Cache locality favours arrays"]) },
        { title: "Stacks and queues", min: 20, content: reading("Stacks and queues", ["Stack = LIFO, queue = FIFO", "Use a stack for undo and parsing", "Use a queue for BFS and scheduling"]) },
      ] },
      { title: "Trees and graphs", lessons: [
        { title: "Binary search trees", min: 30, content: reading("Binary search trees", ["Left < node < right", "Search, insert, delete in O(h)", "Balanced trees keep h = O(log n)"]) },
        { title: "Graph traversal: BFS & DFS", min: 35, content: reading("Graph traversal", ["BFS explores level by level", "DFS goes deep first using a stack or recursion", "Track visited nodes to avoid cycles"]) },
      ] },
    ],
    assignments: [
      { title: "Problem set 1 — Complexity analysis", instructions: "Give the Big-O of each of the 6 snippets in the handout and justify each answer in one or two sentences.", points: 60, dueIn: -2 },
      { title: "Implement a stack-based bracket checker", instructions: "Write a function that returns `True` if every bracket in a string is balanced. Include tests.", points: 100, dueIn: 6 },
    ],
    quizzes: [
      { title: "Big-O quiz", description: "Test your intuition for growth rates.", dueIn: 2, questions: [
        { prompt: "Binary search on a sorted array runs in…", options: ["O(n)", "O(log n)", "O(n log n)", "O(1)"], correct: 1 },
        { prompt: "Two nested loops over n items is…", options: ["O(n)", "O(2n)", "O(n²)", "O(log n)"], correct: 2 },
        { prompt: "Which structure is LIFO?", options: ["Queue", "Stack", "Heap", "Tree"], correct: 1 },
        { prompt: "Accessing `arr[i]` in an array is…", options: ["O(1)", "O(n)", "O(log n)", "O(n²)"], correct: 0 },
      ] },
    ],
  },
  {
    slug: "foundations-of-ux-design",
    code: "UX110",
    term: "Fall 2026",
    coverImage: IMAGES.ux,
    schedule: [[1, "13:00", "14:30", "Studio 1"], [4, "13:00", "14:30", "Studio 1"]],
    title: "Foundations of UX Design",
    summary: "Research, wireframe and test digital products people love to use.",
    description: "Learn the full UX process used at leading product teams.\n\n- User research and personas\n- Information architecture\n- Wireframing and prototyping\n- Usability testing",
    category: "Design",
    level: "BEGINNER",
    coverColor: "peach",
    instructor: "hina",
    modules: [
      { title: "Understanding users", lessons: [
        { title: "What is UX design?", type: "VIDEO", videoUrl: "https://www.youtube.com/watch?v=SRec90j6lTY", min: 10, content: "An introduction to the discipline and the UX process." },
        { title: "Interviews and personas", min: 20, content: reading("User interviews", ["Ask open questions about past behaviour", "Synthesize findings with affinity mapping", "Personas summarise goals and frustrations"]) },
      ] },
      { title: "Designing solutions", lessons: [
        { title: "Information architecture", min: 20, content: reading("Information architecture", ["Organise content the way users think", "Card sorting reveals mental models", "Navigation should be predictable"]) },
        { title: "Wireframes to prototypes", min: 25, content: reading("Prototyping", ["Start low-fidelity, iterate fast", "Prototype only what you need to test", "Use real content as early as possible"]) },
        { title: "Usability testing", min: 20, content: reading("Usability testing", ["Five users find most major issues", "Give tasks, not instructions", "Observe what people do, not what they say"]) },
      ] },
    ],
    assignments: [
      { title: "Persona & journey map", instructions: "Interview two people about how they study online and produce one persona plus a journey map. Share a Figma link.", points: 100, dueIn: -12 },
    ],
    quizzes: [
      { title: "UX fundamentals", description: "Core concepts from the course.", questions: [
        { prompt: "How many users typically uncover most usability issues?", options: ["1", "5", "20", "100"], correct: 1 },
        { prompt: "Card sorting helps design…", options: ["Colour palettes", "Information architecture", "Animations", "Logos"], correct: 1 },
        { prompt: "A persona represents…", options: ["A real customer", "A team member", "A user archetype", "A stakeholder"], correct: 2 },
      ] },
    ],
  },
  {
    slug: "business-analytics-sql",
    code: "BA230",
    term: "Fall 2026",
    coverImage: IMAGES.analytics,
    schedule: [[0, "14:00", "15:30", "Room 12"], [3, "14:00", "15:30", "Room 12"]],
    title: "Business Analytics with SQL",
    summary: "Turn raw data into decisions — query, aggregate and visualise business metrics.",
    description: "SQL is the language of data. In this course you'll answer real business questions with queries.\n\n- SELECT, WHERE, ORDER BY\n- GROUP BY and aggregates\n- JOINs across tables\n- Building KPI dashboards",
    category: "Data Science",
    level: "INTERMEDIATE",
    coverColor: "butter",
    instructor: "hina",
    modules: [
      { title: "Querying data", lessons: [
        { title: "Watch: databases & SQL basics", type: "VIDEO", videoUrl: "https://www.youtube.com/watch?v=HXV3zeQKqGY", min: 20, content: "Watch the introduction to relational databases, then try the queries below yourself." },
        { title: "SELECT and filtering", min: 20, content: reading("SELECT queries", ["Choose columns with SELECT", "Filter rows with WHERE", "Sort with ORDER BY"], "SELECT name, revenue\nFROM customers\nWHERE country = 'PK'\nORDER BY revenue DESC;") },
        { title: "Aggregation with GROUP BY", min: 25, content: reading("Aggregation", ["COUNT, SUM, AVG, MIN, MAX", "GROUP BY buckets rows", "HAVING filters groups"], "SELECT region, SUM(sales)\nFROM orders\nGROUP BY region;") },
      ] },
      { title: "Combining tables", lessons: [
        { title: "INNER and LEFT JOINs", min: 30, content: reading("Joins", ["INNER JOIN keeps matches only", "LEFT JOIN keeps every row from the left", "Join on keys, not names"]) },
        { title: "From queries to KPIs", min: 25, content: reading("KPIs", ["Define a metric precisely before querying", "Track trends over time", "Segment to find the story"]) },
      ] },
    ],
    assignments: [
      { title: "Sales analysis report", instructions: "Using the sample dataset, find the top 5 products by revenue per region and explain one insight.", points: 100, dueIn: 9 },
    ],
    quizzes: [
      { title: "SQL essentials", description: "Queries, filters and joins.", dueIn: 10, questions: [
        { prompt: "Which clause filters groups after aggregation?", options: ["WHERE", "HAVING", "ORDER BY", "LIMIT"], correct: 1 },
        { prompt: "A LEFT JOIN returns…", options: ["Only matching rows", "All rows from the left table", "All rows from both", "No rows"], correct: 1 },
        { prompt: "COUNT(*) counts…", options: ["Distinct values", "Rows", "Columns", "Nulls only"], correct: 1 },
      ] },
    ],
  },
  {
    slug: "calculus-1",
    code: "MA101",
    term: "Spring 2027",
    coverImage: IMAGES.math,
    schedule: [],
    title: "Calculus I: Limits & Derivatives",
    summary: "Build intuition for change — limits, derivatives and their applications.",
    description: "A visual, intuition-first introduction to calculus.",
    category: "Mathematics",
    level: "BEGINNER",
    coverColor: "lilac",
    instructor: "omar",
    status: "DRAFT",
    modules: [{ title: "Limits", lessons: [{ title: "The essence of calculus", type: "VIDEO", videoUrl: "https://www.youtube.com/watch?v=WUvTyaaNkzM", min: 17, content: "3Blue1Brown's beautiful visual introduction." }, { title: "What is a limit?", min: 20, content: reading("Limits", ["A limit describes where a function is heading", "One-sided limits", "Limits can exist where the function does not"]) }] }],
    assignments: [],
    quizzes: [],
  },
  {
    slug: "general-science-chemistry",
    code: "SCI-08",
    term: "Term 1",
    coverImage: IMAGES.science,
    schedule: [[0, "08:00", "08:45", "Science Lab"], [2, "08:00", "08:45", "Science Lab"], [4, "08:00", "08:45", "Science Lab"]],
    title: "General Science: Atoms & Chemistry",
    summary: "Discover what everything is made of — atoms, elements and the periodic table, with fun experiments.",
    description: "A hands-on science course for Grade 8.\n\n- What atoms are made of\n- Reading the periodic table\n- How elements bond\n- Safe lab experiments at home",
    category: "Science",
    level: "BEGINNER",
    coverColor: "butter",
    instructor: "sana",
    modules: [
      { title: "Atoms", lessons: [
        { title: "Inside the nucleus", type: "VIDEO", videoUrl: "https://www.youtube.com/watch?v=FSyAehMdpyI", min: 10, content: "Watch the video and note down the three particles that make up an atom." },
        { title: "Protons, neutrons & electrons", min: 15, content: reading("Atomic structure", ["Protons are positive, electrons negative, neutrons neutral", "The atomic number is the number of protons", "Electrons live in shells around the nucleus"]) },
      ] },
      { title: "Elements", lessons: [
        { title: "The periodic table", type: "VIDEO", videoUrl: "https://www.youtube.com/watch?v=0RRVV4Diomg", min: 11, content: "How Mendeleev organised the elements — and why the table looks the way it does." },
        { title: "Chemical bonds", type: "VIDEO", videoUrl: "https://www.youtube.com/watch?v=QXT4OVM4vXI", min: 10, content: "Ionic and covalent bonds explained." },
        { title: "Kitchen experiment: crystals", min: 20, content: reading("Growing salt crystals", ["Dissolve salt in warm water until no more dissolves", "Hang a string in the solution", "Observe crystals forming over three days"]) },
      ] },
    ],
    assignments: [
      { title: "Draw an atom", instructions: "Draw and label a carbon atom showing protons, neutrons and electrons. Upload a photo link of your drawing.", points: 20, dueIn: -3 },
      { title: "Crystal experiment diary", instructions: "Keep a 3-day diary of your crystal experiment with one photo per day.", points: 30, dueIn: 4 },
    ],
    quizzes: [
      { title: "Atoms quick check", description: "Five easy questions about atoms.", dueIn: 1, questions: [
        { prompt: "Which particle has a positive charge?", options: ["Electron", "Proton", "Neutron", "Photon"], correct: 1 },
        { prompt: "The atomic number tells us the number of…", options: ["Neutrons", "Electrons shells", "Protons", "Molecules"], correct: 2 },
        { prompt: "Which element has the symbol O?", options: ["Gold", "Osmium", "Oxygen", "Iron"], correct: 2 },
      ] },
    ],
  },
  {
    slug: "english-literature",
    code: "ENG-09",
    term: "Term 1",
    coverImage: IMAGES.books,
    schedule: [[1, "08:00", "08:45", "Room 4"], [3, "08:00", "08:45", "Room 4"]],
    title: "English Language & Literature",
    summary: "Read stories and poems closely, and learn to write about them with confidence.",
    description: "Build reading and writing skills through short stories, poetry and essays.\n\n- Close reading\n- Literary devices\n- Paragraph and essay writing",
    category: "Languages",
    level: "BEGINNER",
    coverColor: "lilac",
    instructor: "sana",
    modules: [
      { title: "Reading closely", lessons: [
        { title: "How and why we read", type: "VIDEO", videoUrl: "https://www.youtube.com/watch?v=MSYw502dJNY", min: 12, content: "Why literature matters, and how to start reading like a writer." },
        { title: "Literary devices", min: 20, content: reading("Literary devices", ["Simile and metaphor compare things", "Personification gives human traits to objects", "Imagery appeals to the five senses"]) },
      ] },
      { title: "Writing", lessons: [
        { title: "The PEEL paragraph", min: 20, content: reading("PEEL paragraphs", ["Point — make one clear claim", "Evidence — quote the text", "Explain — say how the evidence proves the point", "Link — connect back to the question"]) },
      ] },
    ],
    assignments: [{ title: "Poem analysis paragraph", instructions: "Write one PEEL paragraph analysing the imagery in the poem shared in class.", points: 25, dueIn: 6 }],
    quizzes: [],
  },
];

const STUDENTS = [
  "Bilal Hussain", "Ayesha Siddiqui", "Hamza Raza", "Fatima Noor", "Usman Tariq",
  "Zainab Ali", "Daniyal Shah", "Maryam Iqbal", "Hassan Javed", "Noor Fatima", "Ibrahim Qureshi",
];

async function main() {
  console.log("Clearing old data…");
  await prisma.$transaction([
    prisma.attendance.deleteMany(),
    prisma.classSession.deleteMany(),
    prisma.scheduleSlot.deleteMany(),
    prisma.parentLink.deleteMany(),
    prisma.setting.deleteMany(),
    prisma.notification.deleteMany(),
    prisma.post.deleteMany(),
    prisma.thread.deleteMany(),
    prisma.announcement.deleteMany(),
    prisma.quizAttempt.deleteMany(),
    prisma.option.deleteMany(),
    prisma.question.deleteMany(),
    prisma.quiz.deleteMany(),
    prisma.submission.deleteMany(),
    prisma.assignment.deleteMany(),
    prisma.lessonProgress.deleteMany(),
    prisma.enrollment.deleteMany(),
    prisma.lesson.deleteMany(),
    prisma.module.deleteMany(),
    prisma.course.deleteMany(),
    prisma.session.deleteMany(),
    prisma.user.deleteMany(),
  ]);

  const passwordHash = await bcrypt.hash("password123", 10);
  const mkUser = (email: string, name: string, role: "ADMIN" | "INSTRUCTOR" | "STUDENT" | "PARENT", bio?: string, ago = 60, avatarUrl?: string) =>
    prisma.user.create({ data: { email, name, role, bio, avatarUrl, passwordHash, createdAt: new Date(Date.now() - ago * DAY), lastSeenAt: new Date(Date.now() - rand() * 5 * DAY) } });

  await prisma.setting.create({ data: { id: "main", institutionName: "Lumen Academy", institutionType: "UNIVERSITY" } });

  console.log("Creating users…");
  await mkUser("admin@lumen.demo", "Ayesha Malik", "ADMIN", "Registrar and platform administrator.", 120, PORTRAITS.admin);
  const omar = await mkUser("instructor@lumen.demo", "Dr. Omar Khan", "INSTRUCTOR", "PhD in Computer Science. 10+ years teaching programming and algorithms; ex-software engineer.", 100, PORTRAITS.omar);
  const hina = await mkUser("hina@lumen.demo", "Prof. Hina Malik", "INSTRUCTOR", "Product designer turned educator. Teaches UX research and data-driven decision making.", 90, PORTRAITS.hina);
  const sana = await mkUser("sana@lumen.demo", "Ms. Sana Javed", "INSTRUCTOR", "Science and English teacher who loves hands-on experiments.", 85, "https://randomuser.me/api/portraits/women/65.jpg");
  const sara = await mkUser("student@lumen.demo", "Sara Ahmed", "STUDENT", "BSCS student who loves building things for the web.", 45, PORTRAITS.sara);
  const tariq = await mkUser("parent@lumen.demo", "Mr. Tariq Ahmed", "PARENT", undefined, 40, PORTRAITS.parent);
  await prisma.parentLink.create({ data: { parentId: tariq.id, studentId: sara.id, relation: "Father" } });
  const faces = ["men/11", "women/21", "men/22", "women/33", "men/52", "women/79", "men/64", "women/90", "men/86", "women/50", "men/91"];
  const others = [];
  for (const [i, name] of STUDENTS.entries()) {
    others.push(await mkUser(`${name.split(" ")[0]!.toLowerCase()}@lumen.demo`, name, "STUDENT", undefined, 50 - i * 3, `https://randomuser.me/api/portraits/${faces[i]}.jpg`));
  }
  // One quiet learner who signs in rarely — shows up in at-risk lists.
  await prisma.user.update({ where: { id: others[4]!.id }, data: { lastSeenAt: new Date(Date.now() - 16 * DAY) } });

  const instructors = { omar, hina, sana };
  const created: Record<string, Awaited<ReturnType<typeof createCourse>>> = {};

  async function createCourse(c: CourseSeed) {
    const course = await prisma.course.create({
      data: {
        slug: c.slug,
        code: c.code,
        term: c.term,
        coverImage: c.coverImage,
        title: c.title,
        summary: c.summary,
        description: c.description,
        category: c.category,
        level: c.level,
        coverColor: c.coverColor,
        status: c.status ?? "PUBLISHED",
        instructorId: instructors[c.instructor].id,
        createdAt: new Date(Date.now() - 70 * DAY),
      },
    });
    for (const [day, start, end, room] of c.schedule) {
      await prisma.scheduleSlot.create({ data: { courseId: course.id, day, start, end, room } });
    }
    const lessons: { id: string }[] = [];
    for (const [mi, m] of c.modules.entries()) {
      const mod = await prisma.module.create({ data: { courseId: course.id, title: m.title, position: mi } });
      for (const [li, l] of m.lessons.entries()) {
        lessons.push(
          await prisma.lesson.create({
            data: { moduleId: mod.id, title: l.title, type: l.type ?? "TEXT", videoUrl: l.videoUrl, durationMin: l.min ?? 15, content: l.content, position: li },
          }),
        );
      }
    }
    const assignments = [];
    for (const a of c.assignments) {
      assignments.push(await prisma.assignment.create({ data: { courseId: course.id, title: a.title, instructions: a.instructions, points: a.points, dueAt: daysFromNow(a.dueIn) } }));
    }
    const quizzes = [];
    for (const q of c.quizzes) {
      quizzes.push(
        await prisma.quiz.create({
          data: {
            courseId: course.id,
            title: q.title,
            description: q.description,
            dueAt: q.dueIn === undefined ? null : daysFromNow(q.dueIn),
            questions: {
              create: q.questions.map((qq, qi) => ({
                prompt: qq.prompt,
                explain: qq.explain,
                position: qi,
                options: { create: qq.options.map((text, oi) => ({ text, position: oi, isCorrect: oi === qq.correct })) },
              })),
            },
          },
          include: { questions: { include: { options: true } } },
        }),
      );
    }
    return { course, lessons, assignments, quizzes, instructorId: instructors[c.instructor].id };
  }

  console.log("Creating courses…");
  for (const c of COURSES) created[c.slug] = await createCourse(c);

  type Student = { id: string; name: string };

  async function enrollWithActivity(student: Student, slug: string, progress: number, skill: number, daysAgo: number) {
    const { course, lessons, assignments, quizzes } = created[slug]!;
    const done = Math.round(lessons.length * progress);
    const complete = done === lessons.length;
    await prisma.enrollment.create({
      data: { userId: student.id, courseId: course.id, enrolledAt: new Date(Date.now() - daysAgo * DAY), completedAt: complete ? new Date(Date.now() - 3 * DAY) : null },
    });
    for (const [i, l] of lessons.slice(0, done).entries()) {
      await prisma.lessonProgress.create({ data: { userId: student.id, lessonId: l.id, completedAt: new Date(Date.now() - (daysAgo - i - 1) * DAY) } });
    }
    for (const a of assignments) {
      const past = a.dueAt < new Date();
      if (!past && rand() > progress) continue;
      if (past && progress < 0.3 && rand() > 0.3) continue; // struggling learners miss work
      const graded = past || rand() < 0.3;
      const score = Math.min(a.points, Math.round(a.points * Math.min(1, skill + (rand() - 0.5) * 0.2)));
      await prisma.submission.create({
        data: {
          assignmentId: a.id,
          userId: student.id,
          content: `Here is my solution for **${a.title}**.\n\nI broke the problem into small functions, tested each one, and documented the edge cases I found.`,
          linkUrl: rand() > 0.5 ? "https://github.com/example/solution" : null,
          submittedAt: new Date(Math.min(Date.now(), a.dueAt.getTime() - rand() * 3 * DAY)),
          ...(graded && past ? { score, feedback: score / a.points > 0.85 ? "Excellent work — clean, well-tested code." : "Good effort. Review the edge cases we discussed in class.", gradedAt: new Date() } : {}),
        },
      });
    }
    for (const q of quizzes) {
      if (rand() > progress + 0.2) continue;
      const answers: Record<string, string> = {};
      let correct = 0;
      for (const question of q.questions) {
        const right = rand() < skill;
        const opt = right ? question.options.find((o) => o.isCorrect)! : question.options.find((o) => !o.isCorrect)!;
        answers[question.id] = opt.id;
        if (right) correct++;
      }
      await prisma.quizAttempt.create({
        data: { quizId: q.id, userId: student.id, correct, total: q.questions.length, percent: Math.round((correct / q.questions.length) * 100), answers: JSON.stringify(answers), submittedAt: new Date(Date.now() - rand() * 5 * DAY) },
      });
    }
  }

  console.log("Enrolling students…");
  // Sara (the demo student) has a story: one completed course, one in progress, one just started.
  await enrollWithActivity(sara, "foundations-of-ux-design", 1, 0.92, 40);
  await enrollWithActivity(sara, "intro-to-python", 0.56, 0.88, 30);
  await enrollWithActivity(sara, "business-analytics-sql", 0.25, 0.8, 8);
  await enrollWithActivity(sara, "general-science-chemistry", 0.4, 0.9, 20);

  for (const [i, s] of others.entries()) {
    const skill = 0.45 + rand() * 0.5;
    const slugs = ["intro-to-python", "data-structures-algorithms", "foundations-of-ux-design", "business-analytics-sql"].filter((_, j) => (i + j) % 3 !== 0);
    if (i % 2 === 0) slugs.push("general-science-chemistry", "english-literature");
    for (const slug of slugs) await enrollWithActivity(s, slug, i === 4 ? 0.1 : rand(), skill, 10 + Math.floor(rand() * 45));
  }

  console.log("Recording attendance…");
  // How reliably each learner turns up: Sara is diligent, learner #5 is the at-risk example.
  const turnout = new Map<string, number>([[sara.id, 0.96], [others[4]!.id, 0.55]]);
  for (const c of COURSES.filter((x) => x.status !== "DRAFT")) {
    const { course } = created[c.slug]!;
    const roster = await prisma.enrollment.findMany({ where: { courseId: course.id }, select: { userId: true } });
    for (let daysAgo = 35; daysAgo >= 1; daysAgo--) {
      const date = new Date(Date.now() - daysAgo * DAY);
      const slot = c.schedule.find(([day]) => day === (date.getDay() + 6) % 7);
      if (!slot) continue;
      const [h, m] = slot[1].split(":").map(Number);
      date.setHours(h!, m!, 0, 0);
      const session = await prisma.classSession.create({ data: { courseId: course.id, date, topic: c.modules[Math.min(c.modules.length - 1, Math.floor((35 - daysAgo) / 12))]!.title } });
      await prisma.attendance.createMany({
        data: roster.map(({ userId }) => {
          const p = turnout.get(userId) ?? 0.78 + ((userId.charCodeAt(userId.length - 1) % 20) / 100);
          const r = rand();
          const status = r < p ? (rand() < 0.08 ? "LATE" : "PRESENT") : rand() < 0.15 ? "EXCUSED" : "ABSENT";
          return { sessionId: session.id, userId, status };
        }),
      });
    }
  }

  console.log("Posting announcements and discussions…");
  const py = created["intro-to-python"]!;
  const ux = created["foundations-of-ux-design"]!;
  const sql = created["business-analytics-sql"]!;
  await prisma.announcement.createMany({
    data: [
      { courseId: py.course.id, authorId: omar.id, title: "Office hours moved to Thursday", body: "This week's office hours are on **Thursday 4–5pm** instead of Wednesday. Bring your Lab 2 questions!", createdAt: new Date(Date.now() - 1 * DAY) },
      { courseId: py.course.id, authorId: omar.id, title: "Welcome to the course 👋", body: "Start with the *Getting started* module and introduce yourself in Discussions.", createdAt: new Date(Date.now() - 28 * DAY) },
      { courseId: sql.course.id, authorId: hina.id, title: "Dataset for the sales report", body: "The sample dataset is now linked in the assignment instructions.", createdAt: new Date(Date.now() - 2 * DAY) },
      { courseId: ux.course.id, authorId: hina.id, title: "Great persona work!", body: "Your journey maps were fantastic this term — certificates are now available for everyone who finished.", createdAt: new Date(Date.now() - 4 * DAY) },
    ],
  });

  const t1 = await prisma.thread.create({
    data: { courseId: py.course.id, authorId: sara.id, title: "Why does my loop never stop?", body: "My `while` loop keeps running forever:\n\n```\ni = 0\nwhile i < 5:\n    print(i)\n```\n\nWhat am I missing?", resolved: true, createdAt: new Date(Date.now() - 5 * DAY) },
  });
  await prisma.post.createMany({
    data: [
      { threadId: t1.id, authorId: others[0]!.id, body: "You never change `i` inside the loop, so `i < 5` is always true.", createdAt: new Date(Date.now() - 5 * DAY + 3600_000) },
      { threadId: t1.id, authorId: omar.id, body: "Exactly right. Add `i += 1` at the end of the loop body. Great question, Sara!", createdAt: new Date(Date.now() - 5 * DAY + 7200_000) },
    ],
  });
  await prisma.thread.create({ data: { courseId: py.course.id, authorId: omar.id, title: "📌 Lab submission guidelines", body: "Paste your code in the answer box and include a link to a GitHub gist if it's longer than 50 lines.", pinned: true, createdAt: new Date(Date.now() - 27 * DAY) } });
  const t3 = await prisma.thread.create({ data: { courseId: py.course.id, authorId: others[2]!.id, title: "Best resources for practising?", body: "Any recommended sites for extra Python exercises?", createdAt: new Date(Date.now() - 2 * DAY) } });
  await prisma.post.create({ data: { threadId: t3.id, authorId: sara.id, body: "I've been using Exercism — the mentoring is really helpful." } });

  console.log("Creating notifications…");
  await prisma.notification.createMany({
    data: [
      { userId: sara.id, title: "Assignment graded", body: "“Lab 1 — Temperature converter” has been graded.", href: `/learn/intro-to-python/assignments/${py.assignments[0]!.id}`, createdAt: new Date(Date.now() - 2 * DAY) },
      { userId: sara.id, title: "📣 Introduction to Python Programming", body: "Office hours moved to Thursday", href: "/learn/intro-to-python/announcements", createdAt: new Date(Date.now() - 1 * DAY) },
      { userId: sara.id, title: "New reply", body: "Dr. Omar Khan replied to “Why does my loop never stop?”.", href: `/learn/intro-to-python/discussions/${t1.id}`, createdAt: new Date(Date.now() - 5 * DAY), readAt: new Date() },
      { userId: sara.id, title: "Course completed 🎓", body: "You finished Foundations of UX Design. Your certificate is ready.", href: "/certificates", createdAt: new Date(Date.now() - 3 * DAY), readAt: new Date() },
      { userId: tariq.id, title: "Absence notice", body: "Sara Ahmed was absent from Introduction to Python Programming.", href: `/children/${sara.id}`, createdAt: new Date(Date.now() - 6 * DAY) },
      { userId: tariq.id, title: "Assignment graded", body: "Sara scored 46/50 on “Lab 1 — Temperature converter”.", href: `/children/${sara.id}`, createdAt: new Date(Date.now() - 2 * DAY) },
      { userId: omar.id, title: "New discussion question", body: "Hamza Raza: Best resources for practising?", href: `/learn/intro-to-python/discussions/${t3.id}`, createdAt: new Date(Date.now() - 2 * DAY) },
    ],
  });

  const counts = await Promise.all([prisma.user.count(), prisma.course.count(), prisma.lesson.count(), prisma.enrollment.count(), prisma.submission.count()]);
  console.log(`Done: ${counts[0]} users, ${counts[1]} courses, ${counts[2]} lessons, ${counts[3]} enrollments, ${counts[4]} submissions.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
