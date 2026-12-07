"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { HelpCircle } from "lucide-react";
import type { Lesson, QuizQuestion } from "@/types/lesson";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { QuizPanel } from "@/components/quiz-panel";

export default function QuizzesPage() {
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [quizzes, setQuizzes] = useState<QuizQuestion[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/lessons", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        const list: Lesson[] = Array.isArray(data.lessons) ? data.lessons : [];
        setLessons(list);
        if (list.length > 0) setSelectedId(list[0].id);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    fetch(`/api/lessons/${selectedId}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data.quizzes)) {
          setQuizzes(data.quizzes);
        } else {
          setQuizzes([]);
        }
      })
      .catch(() => setQuizzes([]));
  }, [selectedId]);

  const selectedLesson = lessons.find((l) => l.id === selectedId);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <HelpCircle className="h-6 w-6 text-primary" />
            Revision Quizzes
          </h1>
          <p className="text-sm text-muted-foreground">
            Generate and practice multiple-choice quizzes from any saved lesson.
          </p>
        </div>

        {lessons.length > 0 && (
          <Select
            value={selectedId}
            onValueChange={(v) => v && setSelectedId(v)}
          >
            <SelectTrigger className="w-full sm:w-80">
              <SelectValue placeholder="Choose a lesson" />
            </SelectTrigger>
            <SelectContent>
              {lessons.map((l) => (
                <SelectItem key={l.id} value={l.id}>
                  {l.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading lessons...</p>
      ) : !selectedLesson ? (
        <Card className="border-dashed">
          <CardContent className="py-12 text-center space-y-3">
            <p className="text-sm text-muted-foreground">
              Save a lesson first to generate revision quizzes.
            </p>
            <Link
              href="/"
              className={buttonVariants({ variant: "outline" })}
            >
              Go to Dashboard
            </Link>
          </CardContent>
        </Card>
      ) : (
        <QuizPanel
          key={`${selectedLesson.id}-${quizzes.length}`}
          lesson={selectedLesson}
          initialQuestions={quizzes}
        />
      )}
    </div>
  );
}
