"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Clock,
  Copy,
  ExternalLink,
  FileText,
  Lightbulb,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import type {
  Lesson,
  NoteType,
  QuizQuestion,
  TutorMessage,
} from "@/types/lesson";
import { buildTimestampUrl, formatTimestamp } from "@/lib/transcript";
import {
  idbDeleteLesson,
  idbGetLesson,
  idbGetQuizzes,
  idbGetTutorMessages,
  idbPutLesson,
  idbSaveQuizzes,
  idbSaveTutorMessages,
} from "@/lib/indexeddb";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { BorderBeam } from "@/components/ui/border-beam";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { MagicCard } from "@/components/ui/magic-card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AiTutorPanel } from "@/components/ai-tutor-panel";
import { QuizPanel } from "@/components/quiz-panel";

const NOTE_TYPE_LABELS: Record<NoteType, string> = {
  concept: "Concept",
  definition: "Definition",
  example: "Example",
  takeaway: "Takeaway",
  explanation: "Explanation",
};

const NOTE_TYPE_COLORS: Record<NoteType, string> = {
  concept: "bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/20",
  definition:
    "bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/20",
  example:
    "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20",
  takeaway:
    "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20",
  explanation:
    "bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/20",
};

export default function LessonDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const lessonId = params?.id;

  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [quizzes, setQuizzes] = useState<QuizQuestion[]>([]);
  const [tutorMessages, setTutorMessages] = useState<TutorMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [regenerating, setRegenerating] = useState(false);
  const [noteFilter, setNoteFilter] = useState<string>("all");
  const [transcriptQuery, setTranscriptQuery] = useState("");

  const loadLesson = useCallback(async () => {
    if (!lessonId) return;
    try {
      const [cachedLesson, cachedQuizzes, cachedMsgs] = await Promise.all([
        idbGetLesson(lessonId),
        idbGetQuizzes(lessonId),
        idbGetTutorMessages(lessonId),
      ]);
      if (cachedLesson) {
        setLesson(cachedLesson);
        setQuizzes(cachedQuizzes);
        setTutorMessages(cachedMsgs);
      }

      const res = await fetch(`/api/lessons/${lessonId}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        if (data.lesson) {
          setLesson(data.lesson);
          await idbPutLesson(data.lesson);
        }
        if (Array.isArray(data.quizzes)) {
          setQuizzes(data.quizzes);
          await idbSaveQuizzes(lessonId, data.quizzes);
        }
        if (Array.isArray(data.tutorMessages)) {
          setTutorMessages(data.tutorMessages);
          await idbSaveTutorMessages(lessonId, data.tutorMessages);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [lessonId]);

  useEffect(() => {
    loadLesson();
  }, [loadLesson]);

  async function handleRegenerate() {
    if (!lesson) return;
    setRegenerating(true);
    try {
      const res = await fetch("/api/notes/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lessonId: lesson.id,
          forceRegenerate: true,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.status === "error") {
        throw new Error(data.error || "Failed to regenerate notes");
      }
      if (data.lesson) {
        setLesson(data.lesson);
        await idbPutLesson(data.lesson);
        toast.success("Notes regenerated successfully!");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Regeneration failed");
    } finally {
      setRegenerating(false);
    }
  }

  async function handleDelete() {
    if (!lesson) return;
    try {
      const res = await fetch(`/api/lessons/${lesson.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete lesson");
      await idbDeleteLesson(lesson.id);
      toast.success("Lesson deleted");
      router.push("/lessons");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    }
  }

  const filteredNotes = useMemo(() => {
    const all = lesson?.notes?.notes ?? [];
    if (noteFilter === "all") return all;
    return all.filter((n) => n.noteType === noteFilter);
  }, [lesson, noteFilter]);

  const filteredTranscript = useMemo(() => {
    const segs = lesson?.transcript ?? [];
    const q = transcriptQuery.trim().toLowerCase();
    if (!q) return segs;
    return segs.filter((s) => s.text.toLowerCase().includes(q));
  }, [lesson, transcriptQuery]);

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-4">
            <Skeleton className="h-40 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
          <Skeleton className="h-[500px] w-full" />
        </div>
      </div>
    );
  }

  if (!lesson) {
    return (
      <Card className="border-dashed">
        <CardContent className="py-14 text-center space-y-4">
          <p className="text-base font-medium">Lesson not found</p>
          <Link
            href="/lessons"
            className={buttonVariants({ variant: "outline" })}
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to My Lessons
          </Link>
        </CardContent>
      </Card>
    );
  }

  const NOTE_BORDER_COLORS: Record<NoteType, string> = {
    concept: "border-l-blue-500",
    definition: "border-l-purple-500",
    example: "border-l-emerald-500",
    takeaway: "border-l-amber-500",
    explanation: "border-l-slate-500",
  };

  async function handleCopyMarkdown() {
    if (!lesson?.notes) return;
    const md = [
      `# ${lesson.title}`,
      `\n## Lesson Overview\n${lesson.notes.lessonOverview}`,
      lesson.notes.mainTopics.length
        ? `\n## Main Topics\n${lesson.notes.mainTopics.map((t) => `- ${t}`).join("\n")}`
        : "",
      `\n## Study Notes\n${lesson.notes.notes
        .map(
          (n) =>
            `### ${n.heading} [${formatTimestamp(n.timestamp)}] (${n.noteType})\n${n.content}`
        )
        .join("\n\n")}`,
      lesson.notes.revisionSummary
        ? `\n## Revision Summary\n${lesson.notes.revisionSummary}`
        : "",
    ]
      .filter(Boolean)
      .join("\n");
    await navigator.clipboard.writeText(md);
    toast.success("Study notes copied as Markdown!");
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1.5">
          <Link
            href="/lessons"
            className="inline-flex items-center text-xs text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="mr-1 h-3.5 w-3.5" />
            Back to My Lessons
          </Link>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
            {lesson.title}
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span>
              Saved{" "}
              {new Date(lesson.createdAt).toLocaleDateString(undefined, {
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
            </span>
            {lesson.duration ? (
              <span>• {Math.round(lesson.duration / 60)} min</span>
            ) : null}
            <span>• {lesson.transcript.length} transcript segments</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {lesson.notes && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleCopyMarkdown}
            >
              <Copy className="mr-1.5 h-3.5 w-3.5" />
              Copy Markdown
            </Button>
          )}
          <a
            href={lesson.videoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
            Open Video
          </a>
          <Button
            variant="outline"
            size="sm"
            onClick={handleRegenerate}
            disabled={regenerating || lesson.transcript.length === 0}
          >
            {regenerating ? (
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
            )}
            Regenerate Notes
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="text-muted-foreground hover:text-destructive"
            onClick={handleDelete}
            aria-label="Delete lesson"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {lesson.status === "failed" && (
        <Alert variant="destructive">
          <AlertTitle>Note Generation Failed</AlertTitle>
          <AlertDescription>
            Ensure Ollama is running locally with your configured model, then
            click &ldquo;Regenerate Notes&rdquo;.
          </AlertDescription>
        </Alert>
      )}

      {/* Workspace Grid: Left (Notes/Transcript/Quiz), Right (AI Tutor) */}
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        <div className="lg:col-span-7 xl:col-span-8 space-y-6">
          <Tabs defaultValue="notes" className="w-full">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="notes">Structured Notes</TabsTrigger>
              <TabsTrigger value="transcript">
                Transcript ({lesson.transcript.length})
              </TabsTrigger>
              <TabsTrigger value="quiz">Revision Quiz</TabsTrigger>
            </TabsList>

            {/* Structured Notes Tab */}
            <TabsContent value="notes" className="space-y-5 mt-4">
              {!lesson.notes ? (
                <Card className="border-dashed">
                  <CardContent className="py-10 text-center space-y-3">
                    <Sparkles className="h-8 w-8 mx-auto text-muted-foreground/50" />
                    <p className="text-sm font-medium">
                      No structured notes generated yet
                    </p>
                    <Button
                      size="sm"
                      onClick={handleRegenerate}
                      disabled={regenerating || lesson.transcript.length === 0}
                    >
                      {regenerating ? "Generating..." : "Generate Notes Now"}
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <>
                  {/* Lesson Overview */}
                  <MagicCard
                    className="relative overflow-hidden rounded-2xl border border-border/70 bg-card p-5 shadow-xs"
                    gradientColor="rgba(99, 102, 241, 0.08)"
                  >
                    <BorderBeam
                      size={180}
                      duration={14}
                      colorFrom="#6366f1"
                      colorTo="#a855f7"
                    />
                    <div className="space-y-3">
                      <div className="flex items-center gap-2 text-sm font-semibold">
                        <div className="rounded-lg bg-primary/10 p-1.5 text-primary">
                          <FileText className="h-4 w-4" />
                        </div>
                        Lesson Overview
                      </div>
                      <p className="text-sm text-muted-foreground leading-relaxed">
                        {lesson.notes.lessonOverview}
                      </p>
                      {lesson.notes.mainTopics.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {lesson.notes.mainTopics.map((topic) => (
                            <Badge
                              key={topic}
                              variant="secondary"
                              className="rounded-md font-medium"
                            >
                              {topic}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>
                  </MagicCard>

                  {/* Filter pills */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        "all",
                        "concept",
                        "definition",
                        "example",
                        "takeaway",
                        "explanation",
                      ] as const
                    ).map((t) => (
                      <Button
                        key={t}
                        size="sm"
                        variant={noteFilter === t ? "default" : "outline"}
                        className="h-7 text-xs capitalize"
                        onClick={() => setNoteFilter(t)}
                      >
                        {t === "all"
                          ? `All (${lesson.notes?.notes.length ?? 0})`
                          : NOTE_TYPE_LABELS[t]}
                      </Button>
                    ))}
                  </div>

                  {/* Notes List */}
                  <div className="space-y-3">
                    {filteredNotes.map((note) => (
                      <MagicCard
                        key={note.id}
                        className={`rounded-2xl border border-border/70 border-l-4 ${NOTE_BORDER_COLORS[note.noteType] ?? "border-l-primary"} bg-card p-4 sm:p-5 shadow-xs transition-shadow hover:shadow-sm`}
                        gradientColor="rgba(99, 102, 241, 0.06)"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2 pb-2.5">
                          <h3 className="text-base font-semibold leading-snug tracking-tight">
                            {note.heading}
                          </h3>
                          <div className="flex items-center gap-2 shrink-0">
                            <Badge
                              variant="outline"
                              className={`text-[11px] font-medium ${NOTE_TYPE_COLORS[note.noteType] ?? ""}`}
                            >
                              {NOTE_TYPE_LABELS[note.noteType] ?? note.noteType}
                            </Badge>
                            <a
                              href={buildTimestampUrl(
                                lesson.videoUrl,
                                note.timestamp
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg bg-primary/10 px-2.5 py-1 text-xs font-mono font-medium text-primary hover:bg-primary/20 transition-colors"
                              title={`Jump to ${formatTimestamp(note.timestamp)}`}
                            >
                              <Clock className="h-3 w-3" />
                              {formatTimestamp(note.timestamp)}
                            </a>
                          </div>
                        </div>
                        <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">
                          {note.content}
                        </p>
                      </MagicCard>
                    ))}
                  </div>

                  {/* Revision Summary */}
                  {lesson.notes.revisionSummary && (
                    <Card className="border-amber-500/30 bg-amber-500/5">
                      <CardHeader className="pb-2">
                        <CardTitle className="text-base flex items-center gap-2">
                          <Lightbulb className="h-4 w-4 text-amber-500" />
                          Revision Summary
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <p className="text-sm text-foreground/90 leading-relaxed whitespace-pre-wrap">
                          {lesson.notes.revisionSummary}
                        </p>
                      </CardContent>
                    </Card>
                  )}
                </>
              )}
            </TabsContent>

            {/* Transcript Tab */}
            <TabsContent value="transcript" className="space-y-4 mt-4">
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search transcript..."
                  value={transcriptQuery}
                  onChange={(e) => setTranscriptQuery(e.target.value)}
                  className="pl-8"
                />
              </div>

              <Card>
                <ScrollArea className="h-[480px] p-4">
                  <div className="space-y-3">
                    {filteredTranscript.length === 0 ? (
                      <p className="text-xs text-muted-foreground text-center py-8">
                        No matching transcript segments.
                      </p>
                    ) : (
                      filteredTranscript.map((seg) => (
                        <div
                          key={seg.id}
                          className="flex items-start gap-3 rounded-lg p-2 hover:bg-muted/40 transition-colors"
                        >
                          <a
                            href={buildTimestampUrl(
                              lesson.videoUrl,
                              seg.startTime
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="shrink-0 rounded bg-primary/10 px-2 py-0.5 font-mono text-xs text-primary hover:bg-primary/20"
                          >
                            {formatTimestamp(seg.startTime)}
                          </a>
                          <p className="text-sm text-foreground/90 leading-relaxed">
                            {seg.text}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </ScrollArea>
              </Card>
            </TabsContent>

            {/* Revision Quiz Tab */}
            <TabsContent value="quiz" className="mt-4">
              <QuizPanel
                key={`${lesson.id}-quiz-${quizzes.length}`}
                lesson={lesson}
                initialQuestions={quizzes}
              />
            </TabsContent>
          </Tabs>
        </div>

        {/* Right Sticky AI Tutor */}
        <div className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-6">
          <AiTutorPanel
            key={`${lesson.id}-tutor-${tutorMessages.length}`}
            lesson={lesson}
            initialMessages={tutorMessages}
          />
        </div>
      </div>
    </div>
  );
}
