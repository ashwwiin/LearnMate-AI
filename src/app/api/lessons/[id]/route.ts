import { handleOptions, jsonWithCors } from "@/lib/cors";
import {
  deleteLessonById,
  getLessonById,
  getQuizzesByLessonId,
  getTutorMessagesByLessonId,
} from "@/lib/server-store";

export async function OPTIONS() {
  return handleOptions();
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const lesson = await getLessonById(id);
    if (!lesson) {
      return jsonWithCors(
        { status: "error", error: "Lesson not found." },
        { status: 404 }
      );
    }
    const [quizzes, tutorMessages] = await Promise.all([
      getQuizzesByLessonId(id),
      getTutorMessagesByLessonId(id),
    ]);

    return jsonWithCors({
      status: "success",
      lesson,
      quizzes,
      tutorMessages,
    });
  } catch (err) {
    return jsonWithCors(
      {
        status: "error",
        error: err instanceof Error ? err.message : "Failed to load lesson",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const deleted = await deleteLessonById(id);
    if (!deleted) {
      return jsonWithCors(
        { status: "error", error: "Lesson not found." },
        { status: 404 }
      );
    }
    return jsonWithCors({ status: "success", id });
  } catch (err) {
    return jsonWithCors(
      {
        status: "error",
        error: err instanceof Error ? err.message : "Failed to delete lesson",
      },
      { status: 500 }
    );
  }
}
