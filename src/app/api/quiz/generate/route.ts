import { handleOptions, jsonWithCors } from "@/lib/cors";
import { checkOllamaHealth, generateQuizFromLesson } from "@/lib/ollama";
import {
  getLessonById,
  getSettings,
  saveQuizzesForLesson,
} from "@/lib/server-store";

export async function OPTIONS() {
  return handleOptions();
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      lessonId?: string;
      numQuestions?: number;
    };

    if (!body.lessonId) {
      return jsonWithCors(
        { status: "error", error: "lessonId is required." },
        { status: 400 }
      );
    }

    const lesson = await getLessonById(body.lessonId);
    if (!lesson) {
      return jsonWithCors(
        { status: "error", error: "Lesson not found." },
        { status: 404 }
      );
    }

    const settings = await getSettings();
    const health = await checkOllamaHealth(settings);
    if (!health.ok) {
      return jsonWithCors(
        {
          status: "error",
          code: "OLLAMA_OFFLINE",
          error:
            health.error ||
            `Ollama is not running at ${settings.ollamaBaseUrl}.`,
        },
        { status: 503 }
      );
    }

    const count =
      typeof body.numQuestions === "number"
        ? Math.min(10, Math.max(2, body.numQuestions))
        : 5;

    const questions = await generateQuizFromLesson(lesson, count, settings);
    await saveQuizzesForLesson(lesson.id, questions);

    return jsonWithCors({
      status: "success",
      questions,
    });
  } catch (err) {
    return jsonWithCors(
      {
        status: "error",
        error:
          err instanceof Error ? err.message : "Failed to generate quiz.",
      },
      { status: 500 }
    );
  }
}
