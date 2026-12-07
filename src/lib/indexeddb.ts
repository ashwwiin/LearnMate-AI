"use client";

import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { Lesson, QuizQuestion, TutorMessage } from "@/types/lesson";

interface LearnMateDBSchema extends DBSchema {
  lessons: {
    key: string;
    value: Lesson;
    indexes: { "by-updated": string; "by-videoId": string };
  };
  quizzes: {
    key: string;
    value: { lessonId: string; questions: QuizQuestion[] };
  };
  tutorMessages: {
    key: string;
    value: { lessonId: string; messages: TutorMessage[] };
  };
}

const DB_NAME = "learnmate-ai-db";
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<LearnMateDBSchema>> | null = null;

function getDb(): Promise<IDBPDatabase<LearnMateDBSchema>> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("IndexedDB is only available in the browser"));
  }
  if (!dbPromise) {
    dbPromise = openDB<LearnMateDBSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains("lessons")) {
          const store = db.createObjectStore("lessons", { keyPath: "id" });
          store.createIndex("by-updated", "updatedAt");
          store.createIndex("by-videoId", "videoId");
        }
        if (!db.objectStoreNames.contains("quizzes")) {
          db.createObjectStore("quizzes", { keyPath: "lessonId" });
        }
        if (!db.objectStoreNames.contains("tutorMessages")) {
          db.createObjectStore("tutorMessages", { keyPath: "lessonId" });
        }
      },
    });
  }
  return dbPromise;
}

export async function idbGetAllLessons(): Promise<Lesson[]> {
  try {
    const db = await getDb();
    const lessons = await db.getAll("lessons");
    return lessons.sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
  } catch {
    return [];
  }
}

export async function idbSyncLessons(lessons: Lesson[]): Promise<void> {
  try {
    const db = await getDb();
    const tx = db.transaction("lessons", "readwrite");
    await tx.store.clear();
    for (const lesson of lessons) {
      await tx.store.put(lesson);
    }
    await tx.done;
  } catch {
    // Ignore IndexedDB errors when unavailable
  }
}

export async function idbPutLesson(lesson: Lesson): Promise<void> {
  try {
    const db = await getDb();
    await db.put("lessons", lesson);
  } catch {
    // Ignore
  }
}

export async function idbGetLesson(id: string): Promise<Lesson | undefined> {
  try {
    const db = await getDb();
    return await db.get("lessons", id);
  } catch {
    return undefined;
  }
}

export async function idbDeleteLesson(id: string): Promise<void> {
  try {
    const db = await getDb();
    const tx = db.transaction(["lessons", "quizzes", "tutorMessages"], "readwrite");
    await tx.objectStore("lessons").delete(id);
    await tx.objectStore("quizzes").delete(id);
    await tx.objectStore("tutorMessages").delete(id);
    await tx.done;
  } catch {
    // Ignore
  }
}

export async function idbSaveQuizzes(
  lessonId: string,
  questions: QuizQuestion[]
): Promise<void> {
  try {
    const db = await getDb();
    await db.put("quizzes", { lessonId, questions });
  } catch {
    // Ignore
  }
}

export async function idbGetQuizzes(lessonId: string): Promise<QuizQuestion[]> {
  try {
    const db = await getDb();
    const record = await db.get("quizzes", lessonId);
    return record?.questions ?? [];
  } catch {
    return [];
  }
}

export async function idbSaveTutorMessages(
  lessonId: string,
  messages: TutorMessage[]
): Promise<void> {
  try {
    const db = await getDb();
    await db.put("tutorMessages", { lessonId, messages });
  } catch {
    // Ignore
  }
}

export async function idbGetTutorMessages(
  lessonId: string
): Promise<TutorMessage[]> {
  try {
    const db = await getDb();
    const record = await db.get("tutorMessages", lessonId);
    return record?.messages ?? [];
  } catch {
    return [];
  }
}
