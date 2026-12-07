import { promises as fs } from "fs";
import path from "path";
import {
  AppSettings,
  DEFAULT_SETTINGS,
  Lesson,
  QuizQuestion,
  TutorMessage,
} from "@/types/lesson";

interface LocalDatabase {
  lessons: Lesson[];
  quizzes: Record<string, QuizQuestion[]>;
  tutorMessages: Record<string, TutorMessage[]>;
  settings: AppSettings;
}

const DATA_DIR = path.join(process.cwd(), ".data");
const DB_PATH = path.join(DATA_DIR, "learnmate-db.json");

const EMPTY_DB: LocalDatabase = {
  lessons: [],
  quizzes: {},
  tutorMessages: {},
  settings: DEFAULT_SETTINGS,
};

async function ensureDbFile(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    await fs.access(DB_PATH);
  } catch {
    await fs.writeFile(DB_PATH, JSON.stringify(EMPTY_DB, null, 2), "utf-8");
  }
}

async function readDb(): Promise<LocalDatabase> {
  await ensureDbFile();
  try {
    const raw = await fs.readFile(DB_PATH, "utf-8");
    const parsed = JSON.parse(raw) as Partial<LocalDatabase>;
    return {
      lessons: Array.isArray(parsed.lessons) ? parsed.lessons : [],
      quizzes: parsed.quizzes ?? {},
      tutorMessages: parsed.tutorMessages ?? {},
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
    };
  } catch {
    return { ...EMPTY_DB };
  }
}

async function writeDb(db: LocalDatabase): Promise<void> {
  await ensureDbFile();
  const tmpPath = `${DB_PATH}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(db, null, 2), "utf-8");
  await fs.rename(tmpPath, DB_PATH);
}

export async function getAllLessons(): Promise<Lesson[]> {
  const db = await readDb();
  return db.lessons.sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

export async function getLessonById(id: string): Promise<Lesson | null> {
  const db = await readDb();
  return db.lessons.find((l) => l.id === id) ?? null;
}

export async function getLessonByVideoId(videoId: string): Promise<Lesson | null> {
  const db = await readDb();
  return db.lessons.find((l) => l.videoId === videoId) ?? null;
}

export async function upsertLesson(lesson: Lesson): Promise<Lesson> {
  const db = await readDb();
  const idx = db.lessons.findIndex((l) => l.id === lesson.id);
  if (idx >= 0) {
    db.lessons[idx] = lesson;
  } else {
    db.lessons.unshift(lesson);
  }
  await writeDb(db);
  return lesson;
}

export async function deleteLessonById(id: string): Promise<boolean> {
  const db = await readDb();
  const before = db.lessons.length;
  db.lessons = db.lessons.filter((l) => l.id !== id);
  if (db.lessons.length === before) return false;
  delete db.quizzes[id];
  delete db.tutorMessages[id];
  await writeDb(db);
  return true;
}

export async function getQuizzesByLessonId(
  lessonId: string
): Promise<QuizQuestion[]> {
  const db = await readDb();
  return db.quizzes[lessonId] ?? [];
}

export async function saveQuizzesForLesson(
  lessonId: string,
  questions: QuizQuestion[]
): Promise<QuizQuestion[]> {
  const db = await readDb();
  db.quizzes[lessonId] = questions;
  await writeDb(db);
  return questions;
}

export async function getTutorMessagesByLessonId(
  lessonId: string
): Promise<TutorMessage[]> {
  const db = await readDb();
  return db.tutorMessages[lessonId] ?? [];
}

export async function appendTutorMessages(
  lessonId: string,
  messages: TutorMessage[]
): Promise<TutorMessage[]> {
  const db = await readDb();
  const existing = db.tutorMessages[lessonId] ?? [];
  db.tutorMessages[lessonId] = [...existing, ...messages];
  await writeDb(db);
  return db.tutorMessages[lessonId];
}

export async function getSettings(): Promise<AppSettings> {
  const db = await readDb();
  return db.settings;
}

export async function saveSettings(
  partial: Partial<AppSettings>
): Promise<AppSettings> {
  const db = await readDb();
  db.settings = { ...db.settings, ...partial };
  await writeDb(db);
  return db.settings;
}
