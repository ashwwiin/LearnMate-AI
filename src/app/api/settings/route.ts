import { handleOptions, jsonWithCors } from "@/lib/cors";
import { getSettings, saveSettings } from "@/lib/server-store";

export async function OPTIONS() {
  return handleOptions();
}

export async function GET() {
  const settings = await getSettings();
  return jsonWithCors({ status: "success", settings });
}

export async function PUT(req: Request) {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const updates: Record<string, unknown> = {};
    if (typeof body.ollamaBaseUrl === "string" && body.ollamaBaseUrl.trim()) {
      updates.ollamaBaseUrl = body.ollamaBaseUrl.trim();
    }
    if (typeof body.ollamaModel === "string" && body.ollamaModel.trim()) {
      updates.ollamaModel = body.ollamaModel.trim();
    }
    if (
      typeof body.chunkMaxChars === "number" &&
      Number.isFinite(body.chunkMaxChars) &&
      body.chunkMaxChars >= 1000
    ) {
      updates.chunkMaxChars = Math.min(12000, Math.floor(body.chunkMaxChars));
    }
    const settings = await saveSettings(updates);
    return jsonWithCors({ status: "success", settings });
  } catch (err) {
    return jsonWithCors(
      {
        status: "error",
        error: err instanceof Error ? err.message : "Invalid settings payload",
      },
      { status: 400 }
    );
  }
}
