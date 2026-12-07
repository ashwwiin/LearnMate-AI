"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  HelpCircle,
  Loader2,
  RotateCcw,
  Sparkles,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import type { Lesson, QuizQuestion } from "@/types/lesson";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { idbSaveQuizzes } from "@/lib/indexeddb";

export function QuizPanel({
  lesson,
  initialQuestions = [],
}: {
  lesson: Lesson;
  initialQuestions?: QuizQuestion[];
}) {
  const [questions, setQuestions] = useState<QuizQuestion[]>(initialQuestions);
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [generating, setGenerating] = useState(false);

  async function handleGenerateQuiz() {
    setGenerating(true);
    try {
      const res = await fetch("/api/quiz/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lessonId: lesson.id, numQuestions: 5 }),
      });
      const data = await res.json();
      if (!res.ok || data.status === "error") {
        throw new Error(data.error || "Failed to generate quiz");
      }
      if (Array.isArray(data.questions)) {
        setQuestions(data.questions);
        setSelected({});
        setSubmitted(false);
        await idbSaveQuizzes(lesson.id, data.questions);
        toast.success(`Generated ${data.questions.length} revision questions!`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Quiz generation failed");
    } finally {
      setGenerating(false);
    }
  }

  function handleRetry() {
    setSelected({});
    setSubmitted(false);
  }

  const correctCount = questions.reduce(
    (acc, q) => (selected[q.id] === q.correctAnswer ? acc + 1 : acc),
    0
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold flex items-center gap-2">
            <HelpCircle className="h-4 w-4 text-primary" />
            Lesson Revision Quiz
          </h3>
          <p className="text-xs text-muted-foreground">
            Test your understanding with multiple-choice questions generated
            from this lesson.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {questions.length > 0 && submitted && (
            <Button variant="outline" size="sm" onClick={handleRetry}>
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
              Retry Quiz
            </Button>
          )}
          <Button
            size="sm"
            onClick={handleGenerateQuiz}
            disabled={generating}
          >
            {generating ? (
              <>
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <Sparkles className="mr-1.5 h-3.5 w-3.5" />
                {questions.length > 0 ? "Regenerate Quiz" : "Generate Quiz"}
              </>
            )}
          </Button>
        </div>
      </div>

      {submitted && questions.length > 0 && (
        <Card className="border-primary/30 bg-primary/5">
          <CardContent className="flex items-center justify-between py-3 px-4">
            <span className="text-sm font-medium">
              Your Score: {correctCount} / {questions.length} (
              {Math.round((correctCount / questions.length) * 100)}%)
            </span>
            <Badge variant="secondary">
              {correctCount === questions.length
                ? "Perfect!"
                : "Keep Revising"}
            </Badge>
          </CardContent>
        </Card>
      )}

      {questions.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-10 text-center space-y-3">
            <HelpCircle className="h-8 w-8 text-muted-foreground/50" />
            <div className="space-y-1">
              <p className="text-sm font-medium">No quiz generated yet</p>
              <p className="text-xs text-muted-foreground">
                Click &ldquo;Generate Quiz&rdquo; to create revision questions
                from this lesson.
              </p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {questions.map((q, idx) => {
            const userChoice = selected[q.id];
            return (
              <Card key={q.id}>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium leading-snug">
                    {idx + 1}. {q.question}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <div className="grid gap-2">
                    {q.options.map((opt) => {
                      const isSelected = userChoice === opt;
                      const isCorrect = opt === q.correctAnswer;

                      let style =
                        "border-border hover:bg-muted/60 text-foreground";
                      if (submitted) {
                        if (isCorrect) {
                          style =
                            "border-emerald-500 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300";
                        } else if (isSelected && !isCorrect) {
                          style =
                            "border-destructive bg-destructive/10 text-destructive";
                        }
                      } else if (isSelected) {
                        style = "border-primary bg-primary/10 text-primary";
                      }

                      return (
                        <button
                          key={opt}
                          type="button"
                          disabled={submitted}
                          onClick={() =>
                            setSelected((prev) => ({ ...prev, [q.id]: opt }))
                          }
                          className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left text-xs transition-colors ${style}`}
                        >
                          <span>{opt}</span>
                          {submitted && isCorrect && (
                            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                          )}
                          {submitted && isSelected && !isCorrect && (
                            <XCircle className="h-4 w-4 text-destructive shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {submitted && (
                    <div className="mt-2 rounded-lg bg-muted/50 p-2.5 text-xs text-muted-foreground">
                      <span className="font-medium text-foreground">
                        Explanation:{" "}
                      </span>
                      {q.explanation}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}

          {!submitted && (
            <Button
              className="w-full"
              onClick={() => setSubmitted(true)}
              disabled={Object.keys(selected).length === 0}
            >
              Submit Answers
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
