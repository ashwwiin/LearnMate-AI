import {
  DEFAULT_SETTINGS,
  type AppSettings,
  type GeneratedNote,
  type Lesson,
  type NoteType,
  type QuizQuestion,
  type StructuredNotes,
  type TranscriptSegment,
  type TutorMessage,
} from "@/types/lesson";
import { chunkTranscript, formatTimestamp } from "./transcript";

export interface OllamaHealth {
  ok: boolean;
  baseUrl: string;
  configuredModel: string;
  modelAvailable: boolean;
  models: string[];
  error?: string;
}

const VALID_NOTE_TYPES = new Set<NoteType>([
  "concept",
  "definition",
  "example",
  "takeaway",
  "explanation",
]);

export async function checkOllamaHealth(
  settings: AppSettings = DEFAULT_SETTINGS
): Promise<OllamaHealth> {
  const baseUrl = settings.ollamaBaseUrl.replace(/\/+$/, "");
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(`${baseUrl}/api/tags`, {
      signal: controller.signal,
      cache: "no-store",
    });
    clearTimeout(timer);

    if (!res.ok) {
      return {
        ok: false,
        baseUrl,
        configuredModel: settings.ollamaModel,
        modelAvailable: false,
        models: [],
        error: `Ollama responded with HTTP ${res.status}`,
      };
    }

    const data = (await res.json()) as { models?: Array<{ name: string }> };
    const models = (data.models ?? []).map((m) => m.name);
    const modelBase = settings.ollamaModel.split(":")[0].toLowerCase();
    const modelAvailable = models.some(
      (m) =>
        m.toLowerCase() === settings.ollamaModel.toLowerCase() ||
        m.toLowerCase().startsWith(`${modelBase}:`)
    );

    return {
      ok: true,
      baseUrl,
      configuredModel: settings.ollamaModel,
      modelAvailable,
      models,
    };
  } catch (err) {
    return {
      ok: false,
      baseUrl,
      configuredModel: settings.ollamaModel,
      modelAvailable: false,
      models: [],
      error:
        err instanceof Error
          ? err.name === "AbortError"
            ? "Connection to Ollama timed out. Is Ollama running?"
            : `Cannot connect to Ollama at ${baseUrl}: ${err.message}`
          : "Cannot connect to Ollama",
    };
  }
}

function stripThinkingAndFences(raw: string): string {
  return raw
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/```json\s*/gi, "")
    .replace(/```\s*/g, "")
    .trim();
}

function extractJsonObject(raw: string): unknown {
  const cleaned = stripThinkingAndFences(raw);
  try {
    return JSON.parse(cleaned);
  } catch {
    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      const slice = cleaned.slice(firstBrace, lastBrace + 1);
      return JSON.parse(slice);
    }
    throw new Error("Model did not return valid JSON");
  }
}

async function callOllamaChat(
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>,
  settings: AppSettings,
  options: { json?: boolean; temperature?: number } = {}
): Promise<string> {
  const baseUrl = settings.ollamaBaseUrl.replace(/\/+$/, "");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 120000);

  try {
    const body: Record<string, unknown> = {
      model: settings.ollamaModel,
      messages,
      stream: false,
      think: false,
      keep_alive: "10m",
      options: {
        temperature: options.temperature ?? 0.25,
        num_ctx: 8192,
      },
    };
    if (options.json) {
      body.format = "json";
    }

    const res = await fetch(`${baseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(
        `Ollama API error (${res.status}): ${errText || res.statusText}`
      );
    }

    const data = (await res.json()) as {
      message?: { content?: string };
      response?: string;
    };
    const content = data.message?.content ?? data.response ?? "";
    if (!content.trim()) {
      throw new Error("Ollama returned an empty response");
    }
    return content;
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error("Ollama request timed out while generating response.");
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

function clampTimestamp(
  rawTs: unknown,
  chunkStart: number,
  chunkEnd: number,
  duration?: number
): number {
  let num = typeof rawTs === "number" ? rawTs : Number(rawTs);
  if (!Number.isFinite(num) || num < 0) {
    num = chunkStart;
  }
  const maxAllowed =
    typeof duration === "number" && duration > 0
      ? duration
      : Math.max(chunkEnd + 60, chunkStart + 60);
  if (num > maxAllowed) {
    num = chunkEnd;
  }
  return Math.floor(num);
}

function validateNoteItem(
  item: unknown,
  index: number,
  chunkStart: number,
  chunkEnd: number,
  duration?: number
): GeneratedNote | null {
  if (!item || typeof item !== "object") return null;
  const obj = item as Record<string, unknown>;
  const heading = String(obj.heading ?? "").trim();
  const content = String(obj.content ?? "").trim();
  if (!heading || !content) return null;

  const rawType = String(obj.noteType ?? "concept").toLowerCase() as NoteType;
  const noteType: NoteType = VALID_NOTE_TYPES.has(rawType)
    ? rawType
    : "concept";

  return {
    id: `note_${Date.now()}_${index}_${Math.random().toString(36).slice(2, 6)}`,
    heading,
    content,
    timestamp: clampTimestamp(obj.timestamp, chunkStart, chunkEnd, duration),
    noteType,
  };
}

export async function generateNotesFromTranscript(
  title: string,
  transcript: TranscriptSegment[],
  duration?: number,
  settings: AppSettings = DEFAULT_SETTINGS
): Promise<StructuredNotes> {
  if (!transcript || transcript.length === 0) {
    throw new Error("Cannot generate notes from an empty transcript.");
  }

  const chunks = chunkTranscript(transcript, settings.chunkMaxChars);
  const allNotes: GeneratedNote[] = [];
  const mainTopicsSet = new Set<string>();
  const chunkSummaries: string[] = [];

  // Process chunks sequentially to respect 8 GB RAM constraint
  for (const chunk of chunks) {
    const systemPrompt = `You are an expert educational note-taking assistant.
Analyze the provided video transcript chunk and create detailed, structured study notes.

Rules:
1. Preserve technical terminology accurately.
2. Do NOT invent information not supported by the transcript.
3. Associate each note with a numeric timestamp in seconds from the transcript (e.g. from [MM:SS | 125s] use 125).
4. Include concepts, definitions, practical examples, detailed explanations, and important takeaways when present in the chunk.
5. Return ONLY valid JSON matching this exact schema:
{
  "chunkSummary": "1-2 sentence summary of this section",
  "mainTopics": ["Topic 1", "Topic 2"],
  "notes": [
    {
      "heading": "Clear Topic Heading",
      "content": "Clear, thorough explanation based only on the transcript.",
      "timestamp": 125,
      "noteType": "concept"
    }
  ]
}
Allowed noteType values: "concept", "definition", "example", "takeaway", "explanation".`;

    const userPrompt = `Video Title: ${title}
Chunk ${chunk.index + 1} of ${chunks.length} (${formatTimestamp(chunk.startTime)} to ${formatTimestamp(chunk.endTime)})

Transcript:
${chunk.text}`;

    let parsed: Record<string, unknown> | null = null;
    let lastErr: unknown = null;

    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const raw = await callOllamaChat(
          [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
          settings,
          { json: true, temperature: 0.2 }
        );
        const extracted = extractJsonObject(raw);
        if (extracted && typeof extracted === "object") {
          parsed = extracted as Record<string, unknown>;
          break;
        }
      } catch (err) {
        lastErr = err;
      }
    }

    if (!parsed) {
      throw lastErr instanceof Error
        ? lastErr
        : new Error("Failed to parse structured notes from Ollama");
    }

    if (typeof parsed.chunkSummary === "string" && parsed.chunkSummary.trim()) {
      chunkSummaries.push(parsed.chunkSummary.trim());
    }

    if (Array.isArray(parsed.mainTopics)) {
      for (const topic of parsed.mainTopics) {
        const t = String(topic).trim();
        if (t) mainTopicsSet.add(t);
      }
    }

    if (Array.isArray(parsed.notes)) {
      parsed.notes.forEach((item, idx) => {
        const validated = validateNoteItem(
          item,
          allNotes.length + idx,
          chunk.startTime,
          chunk.endTime,
          duration
        );
        if (validated) {
          // Avoid near-duplicate headings from chunk overlap
          const isDup = allNotes.some(
            (n) =>
              n.heading.toLowerCase() === validated.heading.toLowerCase() &&
              Math.abs(n.timestamp - validated.timestamp) < 30
          );
          if (!isDup) {
            allNotes.push(validated);
          }
        }
      });
    }
  }

  if (allNotes.length === 0) {
    throw new Error(
      "AI did not produce any valid study notes from the transcript. Please retry."
    );
  }

  // Generate cohesive overview and revision summary (skip extra LLM call for 1-chunk lessons)
  let lessonOverview = chunkSummaries.join(" ").trim();
  let revisionSummary = "";

  if (chunks.length > 1) {
    try {
      const synthesisPrompt = `Based on these section summaries and key note headings for "${title}", write a concise Lesson Overview (2-3 sentences) and a Revision Summary (3-5 bullet points as a single string). Do not invent facts.
Return ONLY JSON: { "lessonOverview": "...", "revisionSummary": "..." }

Summaries:
${chunkSummaries.join("\n")}

Note Headings:
${allNotes.map((n) => `- ${n.heading}`).join("\n")}`;

      const rawSynth = await callOllamaChat(
        [{ role: "user", content: synthesisPrompt }],
        settings,
        { json: true, temperature: 0.2 }
      );
      const synth = extractJsonObject(rawSynth) as Record<string, unknown>;
      if (
        typeof synth.lessonOverview === "string" &&
        synth.lessonOverview.trim()
      ) {
        lessonOverview = synth.lessonOverview.trim();
      }
      if (
        typeof synth.revisionSummary === "string" &&
        synth.revisionSummary.trim()
      ) {
        revisionSummary = synth.revisionSummary.trim();
      }
    } catch {
      // Fallback if synthesis step fails; we still have chunk summaries and notes
    }
  }

  if (!lessonOverview) {
    lessonOverview = `Structured study notes generated for "${title}" covering ${allNotes.length} key points.`;
  }
  if (!revisionSummary) {
    revisionSummary = allNotes
      .slice(0, 5)
      .map((n) => `• ${n.heading} (${formatTimestamp(n.timestamp)})`)
      .join("\n");
  }

  return {
    lessonOverview,
    mainTopics: Array.from(mainTopicsSet).slice(0, 12),
    notes: allNotes.sort((a, b) => a.timestamp - b.timestamp),
    revisionSummary,
  };
}

function selectRelevantTranscriptExcerpts(
  lesson: Lesson,
  question: string,
  maxChars = 3200
): string {
  const words = question
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 2);

  if (lesson.transcript.length === 0) return "";

  const scored = lesson.transcript.map((seg, idx) => {
    const lower = seg.text.toLowerCase();
    let score = 0;
    for (const w of words) {
      if (lower.includes(w)) score += 1;
    }
    return { seg, idx, score };
  });

  const top = [...scored]
    .sort((a, b) => b.score - a.score)
    .slice(0, 12)
    .sort((a, b) => a.idx - b.idx);

  let result = "";
  for (const item of top) {
    const line = `[${formatTimestamp(item.seg.startTime)}] ${item.seg.text}\n`;
    if (result.length + line.length > maxChars) break;
    result += line;
  }
  return result;
}

export async function answerTutorQuestion(
  lesson: Lesson,
  question: string,
  history: TutorMessage[],
  settings: AppSettings = DEFAULT_SETTINGS
): Promise<string> {
  const notesText = lesson.notes
    ? [
        `Overview: ${lesson.notes.lessonOverview}`,
        ...lesson.notes.notes.map(
          (n) => `[${formatTimestamp(n.timestamp)}] ${n.heading}: ${n.content}`
        ),
      ].join("\n")
    : lesson.summary;

  const excerpts = selectRelevantTranscriptExcerpts(lesson, question);

  const systemPrompt = `You are LearnMate AI, a helpful and accurate AI learning tutor.
You are answering a student's question about the lesson: "${lesson.title}".

CRITICAL RULES:
1. Ground your answer strictly in the provided lesson notes and transcript excerpts.
2. Cite relevant timestamps (e.g., [04:35]) when referring to concepts explained in the video.
3. If the lesson transcript and notes do NOT contain enough information to answer the question, clearly state: "The lesson transcript does not cover enough detail to answer this fully," and only mention what is actually present.
4. Never invent facts as something the instructor said.
5. Keep explanations clear, concise, and student-friendly.`;

  const contextMessage = `LESSON NOTES:\n${notesText.slice(0, 2800)}\n\nRELEVANT TRANSCRIPT EXCERPTS:\n${excerpts}`;

  const recentHistory = history.slice(-6).map((m) => ({
    role: m.role,
    content: m.content,
  }));

  const raw = await callOllamaChat(
    [
      { role: "system", content: systemPrompt },
      { role: "user", content: contextMessage },
      ...recentHistory,
      { role: "user", content: question },
    ],
    settings,
    { json: false, temperature: 0.3 }
  );

  return stripThinkingAndFences(raw);
}

export async function generateQuizFromLesson(
  lesson: Lesson,
  numQuestions = 5,
  settings: AppSettings = DEFAULT_SETTINGS
): Promise<QuizQuestion[]> {
  const notesContext = lesson.notes
    ? lesson.notes.notes
        .map((n) => `- ${n.heading}: ${n.content}`)
        .join("\n")
        .slice(0, 3500)
    : lesson.transcript
        .map((s) => s.text)
        .join(" ")
        .slice(0, 3500);

  if (!notesContext.trim()) {
    throw new Error("Not enough lesson content to generate a quiz.");
  }

  const systemPrompt = `You are an educational quiz generator.
Create ${numQuestions} multiple-choice revision questions based ONLY on the provided lesson content.

Return ONLY valid JSON matching this schema:
{
  "questions": [
    {
      "question": "Clear question text?",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctAnswer": "Option A",
      "explanation": "Brief explanation referencing the lesson."
    }
  ]
}
Ensure "correctAnswer" exactly matches one of the 4 strings in "options".`;

  const raw = await callOllamaChat(
    [
      { role: "system", content: systemPrompt },
      {
        role: "user",
        content: `Lesson Title: ${lesson.title}\n\nLesson Content:\n${notesContext}`,
      },
    ],
    settings,
    { json: true, temperature: 0.3 }
  );

  const parsed = extractJsonObject(raw) as { questions?: unknown[] };
  if (!parsed || !Array.isArray(parsed.questions)) {
    throw new Error("Invalid quiz format returned by Ollama.");
  }

  const validated: QuizQuestion[] = [];
  parsed.questions.forEach((item, idx) => {
    if (!item || typeof item !== "object") return;
    const obj = item as Record<string, unknown>;
    const question = String(obj.question ?? "").trim();
    const options = Array.isArray(obj.options)
      ? obj.options.map((o) => String(o).trim()).filter(Boolean)
      : [];
    let correctAnswer = String(obj.correctAnswer ?? "").trim();
    const explanation = String(obj.explanation ?? "").trim();

    if (!question || options.length < 2) return;
    if (!options.includes(correctAnswer)) {
      correctAnswer = options[0];
    }

    validated.push({
      id: `quiz_${lesson.id}_${idx + 1}_${Date.now()}`,
      lessonId: lesson.id,
      question,
      options: options.slice(0, 4),
      correctAnswer,
      explanation: explanation || "Review the lesson notes for details.",
    });
  });

  if (validated.length === 0) {
    throw new Error("AI did not generate any valid quiz questions.");
  }

  return validated;
}
