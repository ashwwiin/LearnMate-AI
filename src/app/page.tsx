"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  BrainCircuit,
  FileText,
  Search,
  Sparkles,
  Wifi,
  WifiOff,
} from "lucide-react";
import { toast } from "sonner";
import type { Lesson } from "@/types/lesson";
import {
  idbDeleteLesson,
  idbGetAllLessons,
  idbSyncLessons,
} from "@/lib/indexeddb";
import { AnimatedShinyText } from "@/components/ui/animated-shiny-text";
import { BlurFade } from "@/components/ui/blur-fade";
import { BorderBeam } from "@/components/ui/border-beam";
import { DotPattern } from "@/components/ui/dot-pattern";
import { MagicCard } from "@/components/ui/magic-card";
import { NumberTicker } from "@/components/ui/number-ticker";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { LessonCard } from "@/components/lesson-card";
import { NewLessonDialog } from "@/components/new-lesson-dialog";
import { cn } from "@/lib/utils";

export default function DashboardPage() {
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [ollamaOk, setOllamaOk] = useState<boolean | null>(null);
  const [ollamaModel, setOllamaModel] = useState("qwen3:1.7b");

  const loadData = useCallback(async () => {
    try {
      const cached = await idbGetAllLessons();
      if (cached.length > 0) {
        setLessons(cached);
      }

      const [lessonsRes, healthRes] = await Promise.all([
        fetch("/api/lessons", { cache: "no-store" }),
        fetch("/api/health", { cache: "no-store" }),
      ]);

      if (lessonsRes.ok) {
        const data = await lessonsRes.json();
        const serverLessons = Array.isArray(data.lessons) ? data.lessons : [];
        setLessons(serverLessons);
        await idbSyncLessons(serverLessons);
      }

      if (healthRes.ok) {
        const health = await healthRes.json();
        setOllamaOk(Boolean(health.ollama?.ok));
        if (health.ollama?.configuredModel) {
          setOllamaModel(health.ollama.configuredModel);
        }
      } else {
        setOllamaOk(false);
      }
    } catch {
      setOllamaOk(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!active) return;
      await loadData();
    })();
    return () => {
      active = false;
    };
  }, [loadData]);

  async function handleDelete(id: string) {
    try {
      const res = await fetch(`/api/lessons/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete lesson");
      await idbDeleteLesson(id);
      setLessons((prev) => prev.filter((l) => l.id !== id));
      toast.success("Lesson deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    }
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return lessons;
    return lessons.filter(
      (l) =>
        l.title.toLowerCase().includes(q) ||
        l.summary.toLowerCase().includes(q) ||
        l.notes?.mainTopics?.some((t) => t.toLowerCase().includes(q))
    );
  }, [lessons, search]);

  const totalNotes = useMemo(
    () =>
      lessons.reduce((sum, l) => sum + (l.notes?.notes?.length ?? 0), 0),
    [lessons]
  );

  const completedCount = useMemo(
    () => lessons.filter((l) => l.status === "completed").length,
    [lessons]
  );

  return (
    <div className="space-y-8">
      {/* Hero Banner */}
      <BlurFade delay={0.05}>
        <div className="relative overflow-hidden rounded-2xl border bg-gradient-to-br from-card via-card to-indigo-500/5 p-6 sm:p-8 shadow-sm">
          <DotPattern
            className={cn(
              "opacity-45 [mask-image:radial-gradient(520px_circle_at_center,white,transparent)]"
            )}
          />
          <BorderBeam
            size={240}
            duration={12}
            delay={2}
            colorFrom="#6366f1"
            colorTo="#a855f7"
          />

          <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center rounded-full border bg-background/80 px-3 py-1 text-xs shadow-2xs">
                <Sparkles className="mr-1.5 h-3.5 w-3.5 text-amber-500" />
                <AnimatedShinyText>
                  Watch less like a note-taker. Learn more like a student.
                </AnimatedShinyText>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                Welcome to LearnMate AI
              </h1>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Capture YouTube captions with the Chrome extension or import a
                transcript to generate structured, timestamp-linked study notes,
                quizzes, and AI tutor Q&amp;A powered locally by Ollama.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <NewLessonDialog
                onCreated={(lesson) =>
                  setLessons((prev) => [
                    lesson,
                    ...prev.filter((p) => p.id !== lesson.id),
                  ])
                }
              />
              <Link
                href="/settings"
                className={buttonVariants({ variant: "outline" })}
              >
                Setup Guide
              </Link>
            </div>
          </div>
        </div>
      </BlurFade>

      {/* Stats Row */}
      <div className="grid gap-4 sm:grid-cols-3">
        <BlurFade delay={0.1}>
          <MagicCard
            className="rounded-2xl border border-border/70 bg-card p-5 shadow-xs"
            gradientColor="rgba(99, 102, 241, 0.1)"
          >
            <div className="flex items-center justify-between pb-3">
              <span className="text-xs font-medium text-muted-foreground">
                Saved Lessons
              </span>
              <div className="rounded-xl bg-indigo-500/10 p-2.5 text-indigo-600 dark:text-indigo-400">
                <BookOpen className="h-4 w-4" />
              </div>
            </div>
            <div className="text-3xl font-bold tracking-tight">
              <NumberTicker value={lessons.length} />
            </div>
            <p className="text-xs text-muted-foreground mt-1.5">
              {completedCount} ready for revision
            </p>
          </MagicCard>
        </BlurFade>

        <BlurFade delay={0.15}>
          <MagicCard
            className="rounded-2xl border border-border/70 bg-card p-5 shadow-xs"
            gradientColor="rgba(139, 92, 246, 0.1)"
          >
            <div className="flex items-center justify-between pb-3">
              <span className="text-xs font-medium text-muted-foreground">
                Generated Study Notes
              </span>
              <div className="rounded-xl bg-violet-500/10 p-2.5 text-violet-600 dark:text-violet-400">
                <FileText className="h-4 w-4" />
              </div>
            </div>
            <div className="text-3xl font-bold tracking-tight">
              <NumberTicker value={totalNotes} />
            </div>
            <p className="text-xs text-muted-foreground mt-1.5">
              Timestamp-linked concepts &amp; examples
            </p>
          </MagicCard>
        </BlurFade>

        <BlurFade delay={0.2}>
          <MagicCard
            className="rounded-2xl border border-border/70 bg-card p-5 shadow-xs"
            gradientColor="rgba(16, 185, 129, 0.1)"
          >
            <div className="flex items-center justify-between pb-3">
              <span className="text-xs font-medium text-muted-foreground">
                Local AI Runtime
              </span>
              <div
                className={cn(
                  "rounded-xl p-2.5",
                  ollamaOk
                    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                    : "bg-destructive/10 text-destructive"
                )}
              >
                {ollamaOk ? (
                  <Wifi className="h-4 w-4" />
                ) : (
                  <WifiOff className="h-4 w-4" />
                )}
              </div>
            </div>
            <div className="text-3xl font-bold tracking-tight">
              {ollamaOk === null
                ? "Checking..."
                : ollamaOk
                  ? "Connected"
                  : "Offline"}
            </div>
            <p className="text-xs text-muted-foreground mt-1.5">
              Model:{" "}
              <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px]">
                {ollamaModel}
              </code>
            </p>
          </MagicCard>
        </BlurFade>
      </div>

      {/* Recent Lessons Section */}
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">
              Recent Lessons
            </h2>
            <p className="text-xs text-muted-foreground">
              Click any lesson to view structured notes, timestamps, AI tutor,
              and quizzes.
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search lessons..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 h-9 text-sm"
            />
          </div>
        </div>

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <Card key={n} className="overflow-hidden">
                <Skeleton className="aspect-video w-full" />
                <CardContent className="p-4 space-y-2">
                  <Skeleton className="h-5 w-3/4" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-8 w-full mt-2" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center justify-center py-12 text-center space-y-3">
              <BrainCircuit className="h-10 w-10 text-muted-foreground/50" />
              <div className="space-y-1 max-w-md">
                <p className="text-sm font-medium">
                  {search
                    ? "No lessons match your search"
                    : "No saved lessons yet"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {search
                    ? "Try a different keyword or clear the search filter."
                    : "Open a YouTube tutorial with the LearnMate AI Chrome extension or click 'New Lesson' above to import a sample transcript."}
                </p>
              </div>
              {!search && (
                <NewLessonDialog
                  onCreated={(lesson) =>
                    setLessons((prev) => [lesson, ...prev])
                  }
                />
              )}
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.slice(0, 6).map((lesson, idx) => (
              <BlurFade key={lesson.id} delay={0.04 * idx}>
                <LessonCard lesson={lesson} onDelete={handleDelete} />
              </BlurFade>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
