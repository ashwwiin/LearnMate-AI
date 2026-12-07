import { handleOptions, jsonWithCors } from "@/lib/cors";
import {
  checkOllamaHealth,
  generateNotesFromTranscript,
} from "@/lib/ollama";
import {
  getLessonById,
  getLessonByVideoId,
  getSettings,
  upsertLesson,
} from "@/lib/server-store";
import {
  cleanTranscriptSegments,
  groupTranscriptSegments,
} from "@/lib/transcript";
import type { Lesson, TranscriptSegment } from "@/types/lesson";

export async function OPTIONS() {
  return handleOptions();
}

export async function POST(req: Request) {
  let targetLesson: Lesson | null = null;
  let previousLessonState: Lesson | null = null;

  try {
    const body = (await req.json()) as {
      lessonId?: string;
      videoId?: string;
      title?: string;
      videoUrl?: string;
      thumbnailUrl?: string;
      duration?: number;
      sourcePlatform?: string;
      forceRegenerate?: boolean;
      transcript?: Array<{
        id?: string;
        startTime: number;
        endTime?: number;
        text: string;
      }>;
    };

    if (body.lessonId) {
      targetLesson = await getLessonById(body.lessonId);
    } else if (body.videoId && !body.forceRegenerate) {
      const existing = await getLessonByVideoId(body.videoId);
      if (existing && existing.status === "completed" && existing.notes) {
        return jsonWithCors({
          status: "duplicate",
          message: "A lesson for this video already exists.",
          existingLesson: existing,
        });
      }
      targetLesson = existing;
    } else if (body.videoId && body.forceRegenerate) {
      targetLesson = await getLessonByVideoId(body.videoId);
    }

    const rawTranscript = body.transcript ?? targetLesson?.transcript ?? [];
    if (!Array.isArray(rawTranscript) || rawTranscript.length === 0) {
      return jsonWithCors(
        {
          status: "error",
          error: "Transcript is empty. Captions are required to generate notes.",
        },
        { status: 400 }
      );
    }

    const cleaned = cleanTranscriptSegments(rawTranscript);
    const grouped: TranscriptSegment[] =
      cleaned.length > 0 ? groupTranscriptSegments(cleaned, 25) : [];

    if (grouped.length === 0) {
      return jsonWithCors(
        {
          status: "error",
          error: "Transcript contained no usable text after cleaning.",
        },
        { status: 400 }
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
            `Ollama is not running at ${settings.ollamaBaseUrl}. Start Ollama and try again.`,
        },
        { status: 503 }
      );
    }

    const now = new Date().toISOString();
    previousLessonState = targetLesson ? { ...targetLesson } : null;

    const lessonId =
      targetLesson?.id ??
      body.lessonId ??
      `lesson_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    const videoId =
      body.videoId ?? targetLesson?.videoId ?? `manual_${Date.now()}`;
    const title = body.title?.trim() || targetLesson?.title || "Untitled Lesson";
    const videoUrl =
      body.videoUrl?.trim() ||
      targetLesson?.videoUrl ||
      (videoId.startsWith("manual_")
        ? "https://www.youtube.com"
        : `https://www.youtube.com/watch?v=${videoId}`);

    const processingLesson: Lesson = {
      id: lessonId,
      videoId,
      title,
      videoUrl,
      thumbnailUrl:
        body.thumbnailUrl ||
        targetLesson?.thumbnailUrl ||
        (!videoId.startsWith("manual_")
          ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`
          : undefined),
      duration: body.duration ?? targetLesson?.duration,
      sourcePlatform: body.sourcePlatform || targetLesson?.sourcePlatform || "youtube",
      transcript: grouped,
      notes: targetLesson?.notes ?? null,
      summary: targetLesson?.summary ?? "",
      createdAt: targetLesson?.createdAt ?? now,
      updatedAt: now,
      status: "processing",
    };

    await upsertLesson(processingLesson);
    targetLesson = processingLesson;

    const structuredNotes = await generateNotesFromTranscript(
      processingLesson.title,
      grouped,
      processingLesson.duration,
      settings
    );

    const completedLesson: Lesson = {
      ...processingLesson,
      notes: structuredNotes,
      summary: structuredNotes.lessonOverview,
      updatedAt: new Date().toISOString(),
      status: "completed",
    };

    await upsertLesson(completedLesson);

    return jsonWithCors({
      status: "success",
      lesson: completedLesson,
      notes: structuredNotes.notes,
    });
  } catch (err) {
    // Preserve previously generated notes if regeneration fails (PRD Section 11.2)
    if (targetLesson) {
      if (previousLessonState?.notes) {
        await upsertLesson({
          ...previousLessonState,
          updatedAt: new Date().toISOString(),
        });
      } else {
        await upsertLesson({
          ...targetLesson,
          status: "failed",
          updatedAt: new Date().toISOString(),
        });
      }
    }

    return jsonWithCors(
      {
        status: "error",
        error:
          err instanceof Error
            ? err.message
            : "Failed to generate notes with Ollama.",
      },
      { status: 500 }
    );
  }
}
