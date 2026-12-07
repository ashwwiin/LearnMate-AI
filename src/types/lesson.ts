export type NoteType =
  | "concept"
  | "definition"
  | "example"
  | "takeaway"
  | "explanation";

export interface TranscriptSegment {
  id: string;
  startTime: number;
  endTime?: number;
  text: string;
}

export interface GeneratedNote {
  id: string;
  heading: string;
  content: string;
  timestamp: number;
  noteType: NoteType;
}

export interface StructuredNotes {
  lessonOverview: string;
  mainTopics: string[];
  notes: GeneratedNote[];
  revisionSummary: string;
}

export interface QuizQuestion {
  id: string;
  lessonId: string;
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
}

export interface TutorMessage {
  id: string;
  lessonId: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
}

export type LessonStatus = "pending" | "processing" | "completed" | "failed";

export interface Lesson {
  id: string;
  videoId: string;
  title: string;
  videoUrl: string;
  thumbnailUrl?: string;
  duration?: number;
  sourcePlatform?: string;
  transcript: TranscriptSegment[];
  notes: StructuredNotes | null;
  summary: string;
  createdAt: string;
  updatedAt: string;
  status: LessonStatus;
}

export interface AppSettings {
  ollamaBaseUrl: string;
  ollamaModel: string;
  chunkMaxChars: number;
}

export const DEFAULT_SETTINGS: AppSettings = {
  ollamaBaseUrl: "http://127.0.0.1:11434",
  ollamaModel: "qwen3:1.7b",
  chunkMaxChars: 6500,
};
