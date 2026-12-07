import { handleOptions, jsonWithCors } from "@/lib/cors";
import {
  cleanTranscriptSegments,
  groupTranscriptSegments,
} from "@/lib/transcript";

export async function OPTIONS() {
  return handleOptions();
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      transcript?: Array<{
        id?: string;
        startTime: number;
        endTime?: number;
        text: string;
      }>;
      groupSeconds?: number;
    };

    if (!Array.isArray(body.transcript) || body.transcript.length === 0) {
      return jsonWithCors(
        { status: "error", error: "Transcript array is required and cannot be empty." },
        { status: 400 }
      );
    }

    const cleaned = cleanTranscriptSegments(body.transcript);
    if (cleaned.length === 0) {
      return jsonWithCors(
        { status: "error", error: "Transcript contained no usable caption text." },
        { status: 400 }
      );
    }

    const grouped = groupTranscriptSegments(
      cleaned,
      typeof body.groupSeconds === "number" ? body.groupSeconds : 25
    );

    return jsonWithCors({
      status: "success",
      rawCount: body.transcript.length,
      cleanedCount: cleaned.length,
      groupedCount: grouped.length,
      transcript: grouped,
    });
  } catch (err) {
    return jsonWithCors(
      {
        status: "error",
        error:
          err instanceof Error ? err.message : "Failed to process transcript.",
      },
      { status: 500 }
    );
  }
}
