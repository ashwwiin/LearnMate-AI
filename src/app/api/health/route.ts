import { handleOptions, jsonWithCors } from "@/lib/cors";
import { checkOllamaHealth } from "@/lib/ollama";
import { getSettings } from "@/lib/server-store";

export async function OPTIONS() {
  return handleOptions();
}

export async function GET() {
  const settings = await getSettings();
  const ollama = await checkOllamaHealth(settings);
  return jsonWithCors({
    status: "ok",
    app: "LearnMate AI",
    ollama,
    settings,
  });
}
