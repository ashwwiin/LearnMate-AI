import { handleOptions, jsonWithCors } from "@/lib/cors";
import {
  getAllLessons,
  getLessonByVideoId,
  upsertLesson,
} from "@/lib/server-store";
import {
  cleanTranscriptSegments,
  groupTranscriptSegments,
} from "@/lib/transcript";
import type { Lesson } from "@/types/lesson";

export async function OPTIONS() {
  return handleOptions();
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const videoId = searchParams.get("videoId");
    if (videoId) {
      const existing = await getLessonByVideoId(videoId);
      return jsonWithCors({ status: "success", lesson: existing });
    }
    const lessons = await getAllLessons();
    return jsonWithCors({ status: "success", lessons });
  } catch (err) {
    return jsonWithCors(
      {
        status: "error",
        error: err instanceof Error ? err.message : "Failed to load lessons",
      },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as Partial<Lesson> & {
      rawTranscript?: Array<{
        id?: string;
        startTime: number;
        endTime?: number;
        text: string;
      }>;
    };

    if (!body.title?.trim() || !body.videoUrl?.trim()) {
      return jsonWithCors(
        { status: "error", error: "title and videoUrl are required." },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    const rawSegs = body.rawTranscript ?? body.transcript ?? [];
    const cleaned = cleanTranscriptSegments(rawSegs);
    const grouped =
      cleaned.length > 0 ? groupTranscriptSegments(cleaned, 25) : [];

    const lesson: Lesson = {
      id:
        body.id ||
        `lesson_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      videoId: body.videoId || `manual_${Date.now()}`,
      title: body.title.trim(),
      videoUrl: body.videoUrl.trim(),
      thumbnailUrl:
        body.thumbnailUrl ||
        (body.videoId
          ? `https://i.ytimg.com/vi/${body.videoId}/hqdefault.jpg`
          : undefined),
      duration: body.duration,
      sourcePlatform: body.sourcePlatform || "youtube",
      transcript: grouped,
      notes: body.notes ?? null,
      summary: body.summary ?? "",
      createdAt: body.createdAt ?? now,
      updatedAt: now,
      status: body.status ?? "pending",
    };

    const saved = await upsertLesson(lesson);
    return jsonWithCors({ status: "success", lesson: saved }, { status: 201 });
  } catch (err) {
    return jsonWithCors(
      {
        status: "error",
        error: err instanceof Error ? err.message : "Failed to create lesson",
      },
      { status: 500 }
    );
  }
}
