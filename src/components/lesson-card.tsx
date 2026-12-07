"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  Loader2,
  PlayCircle,
  Trash2,
  AlertCircle,
} from "lucide-react";
import type { Lesson } from "@/types/lesson";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { MagicCard } from "@/components/ui/magic-card";

interface LessonCardProps {
  lesson: Lesson;
  onDelete: (id: string) => void;
}

export function LessonCard({ lesson, onDelete }: LessonCardProps) {
  const formattedDate = new Date(lesson.createdAt).toLocaleDateString(
    undefined,
    { month: "short", day: "numeric", year: "numeric" }
  );

  const noteCount = lesson.notes?.notes?.length ?? 0;

  return (
    <MagicCard
      className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-border/70 bg-card shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
      gradientColor="rgba(99, 102, 241, 0.12)"
      gradientFrom="#6366f1"
      gradientTo="#a855f7"
    >
      <div className="flex flex-1 flex-col">
        <div className="relative aspect-video w-full overflow-hidden bg-muted">
          {lesson.thumbnailUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={lesson.thumbnailUrl}
              alt={lesson.title}
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-indigo-500/15 via-violet-500/10 to-muted">
              <PlayCircle className="h-10 w-10 text-muted-foreground/60" />
            </div>
          )}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-black/15" />

          <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
            <Badge
              variant="secondary"
              className="bg-background/90 backdrop-blur-md text-[11px] font-medium shadow-xs border-0"
            >
              <PlayCircle className="mr-1 h-3 w-3 text-red-500" />
              {lesson.sourcePlatform || "YouTube"}
            </Badge>
          </div>
          <div className="absolute top-2.5 right-2.5">
            {lesson.status === "completed" && (
              <Badge className="bg-emerald-600/90 backdrop-blur-md text-white text-[11px] shadow-xs border-0">
                <CheckCircle2 className="mr-1 h-3 w-3" />
                Ready
              </Badge>
            )}
            {lesson.status === "processing" && (
              <Badge className="bg-amber-500/90 backdrop-blur-md text-white text-[11px] shadow-xs border-0">
                <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                Processing
              </Badge>
            )}
            {lesson.status === "failed" && (
              <Badge
                variant="destructive"
                className="text-[11px] shadow-xs backdrop-blur-md"
              >
                <AlertCircle className="mr-1 h-3 w-3" />
                Failed
              </Badge>
            )}
          </div>
        </div>

        <div className="flex flex-1 flex-col justify-between p-4 space-y-3">
          <div className="space-y-1.5">
            <h3 className="line-clamp-2 text-[15px] font-semibold leading-snug tracking-tight text-foreground">
              {lesson.title}
            </h3>
            <p className="line-clamp-2 text-xs text-muted-foreground leading-relaxed">
              {lesson.summary ||
                lesson.notes?.lessonOverview ||
                "Transcript captured. Open lesson to generate or inspect notes."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1 rounded-md bg-muted/70 px-2 py-0.5">
              <Calendar className="h-3 w-3" />
              {formattedDate}
            </span>
            <span className="inline-flex items-center gap-1 rounded-md bg-muted/70 px-2 py-0.5">
              <FileText className="h-3 w-3 text-primary" />
              {noteCount} notes
            </span>
            {lesson.duration ? (
              <span className="inline-flex items-center gap-1 rounded-md bg-muted/70 px-2 py-0.5 font-mono">
                <Clock className="h-3 w-3" />
                {Math.round(lesson.duration / 60)}m
              </span>
            ) : null}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-border/60 bg-muted/25 px-4 py-3">
        <Link
          href={`/lessons/${lesson.id}`}
          className={buttonVariants({
            size: "sm",
            className: "flex-1 rounded-lg font-medium shadow-xs",
          })}
        >
          Open Study Workspace
          <ArrowRight className="ml-1.5 h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
        </Link>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
          onClick={() => onDelete(lesson.id)}
          aria-label={`Delete ${lesson.title}`}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    </MagicCard>
  );
}
