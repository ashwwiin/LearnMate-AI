import { handleOptions, jsonWithCors } from "@/lib/cors";
import { answerTutorQuestion, checkOllamaHealth } from "@/lib/ollama";
import {
  appendTutorMessages,
  getLessonById,
  getSettings,
  getTutorMessagesByLessonId,
} from "@/lib/server-store";
import type { TutorMessage } from "@/types/lesson";

export async function OPTIONS() {
  return handleOptions();
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const lessonId = searchParams.get("lessonId");
  if (!lessonId) {
    return jsonWithCors(
      { status: "error", error: "lessonId is required." },
      { status: 400 }
    );
  }
  const messages = await getTutorMessagesByLessonId(lessonId);
  return jsonWithCors({ status: "success", messages });
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      lessonId?: string;
      question?: string;
    };

    if (!body.lessonId || !body.question?.trim()) {
      return jsonWithCors(
        { status: "error", error: "lessonId and question are required." },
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

    const history = await getTutorMessagesByLessonId(lesson.id);
    const questionText = body.question.trim();

    const answerText = await answerTutorQuestion(
      lesson,
      questionText,
      history,
      settings
    );

    const now = new Date().toISOString();
    const userMsg: TutorMessage = {
      id: `msg_u_${Date.now()}`,
      lessonId: lesson.id,
      role: "user",
      content: questionText,
      createdAt: now,
    };
    const assistantMsg: TutorMessage = {
      id: `msg_a_${Date.now() + 1}`,
      lessonId: lesson.id,
      role: "assistant",
      content: answerText,
      createdAt: new Date().toISOString(),
    };

    const messages = await appendTutorMessages(lesson.id, [
      userMsg,
      assistantMsg,
    ]);

    return jsonWithCors({
      status: "success",
      answer: answerText,
      messages,
    });
  } catch (err) {
    return jsonWithCors(
      {
        status: "error",
        error:
          err instanceof Error
            ? err.message
            : "AI Tutor failed to answer the question.",
      },
      { status: 500 }
    );
  }
}
