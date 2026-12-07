"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Bot,
  Clock,
  Loader2,
  Send,
  Sparkles,
  User,
} from "lucide-react";
import { toast } from "sonner";
import type { Lesson, TutorMessage } from "@/types/lesson";
import { buildTimestampUrl } from "@/lib/transcript";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MagicCard } from "@/components/ui/magic-card";
import { idbSaveTutorMessages } from "@/lib/indexeddb";

const QUICK_QUESTIONS = [
  "What is the main concept explained in this lesson?",
  "Explain this topic in simple terms.",
  "Give me a practical example from the lesson.",
  "Summarize the most important points.",
];

function parseInlineFormatting(
  line: string,
  videoUrl: string
): React.ReactNode[] {
  // Split on [MM:SS] or [HH:MM:SS] timestamps, **bold**, or `code`
  const tokenRegex =
    /(\[\d{1,2}:\d{2}(?::\d{2})?\]|\*\*[^*]+\*\*|`[^`]+`)/g;
  const parts = line.split(tokenRegex);

  return parts.map((part, idx) => {
    const tsMatch = part.match(/^\[(\d{1,2}):(\d{2})(?::(\d{2}))?\]$/);
    if (tsMatch) {
      const secs = tsMatch[3]
        ? Number(tsMatch[1]) * 3600 +
          Number(tsMatch[2]) * 60 +
          Number(tsMatch[3])
        : Number(tsMatch[1]) * 60 + Number(tsMatch[2]);
      return (
        <a
          key={idx}
          href={buildTimestampUrl(videoUrl, secs)}
          target="_blank"
          rel="noopener noreferrer"
          className="mx-0.5 inline-flex items-center gap-1 rounded-md bg-primary/15 px-1.5 py-0.5 font-mono text-[11px] font-medium text-primary hover:bg-primary/25 transition-colors"
        >
          <Clock className="h-2.5 w-2.5" />
          {part.slice(1, -1)}
        </a>
      );
    }

    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={idx} className="font-semibold text-foreground">
          {part.slice(2, -2)}
        </strong>
      );
    }

    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code
          key={idx}
          className="rounded bg-background/80 px-1 py-0.5 font-mono text-[11px] text-primary border border-border/50"
        >
          {part.slice(1, -1)}
        </code>
      );
    }

    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function FormattedMessage({
  content,
  videoUrl,
}: {
  content: string;
  videoUrl: string;
}) {
  const lines = content.split(/\r?\n/);
  return (
    <div className="space-y-1.5 text-[13px] leading-relaxed">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={i} className="h-1" />;

        if (/^[-*•]\s+/.test(trimmed)) {
          return (
            <div key={i} className="flex items-start gap-2 pl-1">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/70" />
              <span>
                {parseInlineFormatting(
                  trimmed.replace(/^[-*•]\s+/, ""),
                  videoUrl
                )}
              </span>
            </div>
          );
        }

        if (/^\d+\.\s+/.test(trimmed)) {
          const numMatch = trimmed.match(/^(\d+\.)\s+(.*)$/);
          return (
            <div key={i} className="flex items-start gap-2 pl-1">
              <span className="font-mono text-xs font-semibold text-primary shrink-0">
                {numMatch?.[1]}
              </span>
              <span>
                {parseInlineFormatting(numMatch?.[2] || trimmed, videoUrl)}
              </span>
            </div>
          );
        }

        return <p key={i}>{parseInlineFormatting(trimmed, videoUrl)}</p>;
      })}
    </div>
  );
}

export function AiTutorPanel({
  lesson,
  initialMessages = [],
}: {
  lesson: Lesson;
  initialMessages?: TutorMessage[];
}) {
  const [messages, setMessages] = useState<TutorMessage[]>(initialMessages);
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  async function askQuestion(text: string) {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    setLoading(true);
    setQuestion("");

    const optimisticUser: TutorMessage = {
      id: `temp_${crypto.randomUUID()}`,
      lessonId: lesson.id,
      role: "user",
      content: trimmed,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUser]);

    try {
      const res = await fetch("/api/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lessonId: lesson.id,
          question: trimmed,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.status === "error") {
        throw new Error(data.error || "Failed to get answer from AI Tutor");
      }
      if (Array.isArray(data.messages)) {
        setMessages(data.messages);
        await idbSaveTutorMessages(lesson.id, data.messages);
      }
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== optimisticUser.id));
      toast.error(err instanceof Error ? err.message : "AI Tutor error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <MagicCard
      className="overflow-hidden rounded-2xl border border-border/70 bg-card shadow-sm"
      gradientColor="rgba(99, 102, 241, 0.08)"
    >
      <div className="flex h-[600px] flex-col">
      {/* Chatbot Header */}
      <div className="flex shrink-0 items-center justify-between border-b border-border/60 bg-muted/30 px-4 py-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-xs">
            <Bot className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold leading-none tracking-tight">
              AI Learning Assistant
            </h3>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Grounded in lesson transcript
            </p>
          </div>
        </div>
        <Badge
          variant="secondary"
          className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20 text-[11px]"
        >
          <Sparkles className="mr-1 h-3 w-3" />
          Ollama
        </Badge>
      </div>

      {/* Chat Messages Area */}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center space-y-4 py-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <Sparkles className="h-6 w-6" />
              </div>
              <div className="text-center space-y-1 max-w-xs">
                <p className="text-sm font-semibold">Ask about this lesson</p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  I answer questions strictly from{" "}
                  <span className="font-medium text-foreground">
                    {lesson.title}
                  </span>{" "}
                  and cite timestamps.
                </p>
              </div>
              <div className="grid w-full gap-2 pt-1">
                {QUICK_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => askQuestion(q)}
                    disabled={loading}
                    className="flex items-center justify-between rounded-xl border border-border/70 bg-muted/35 px-3.5 py-2.5 text-left text-xs font-medium text-foreground hover:border-primary/40 hover:bg-primary/5 transition-all"
                  >
                    <span>{q}</span>
                    <Send className="h-3 w-3 text-muted-foreground shrink-0 ml-2" />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex gap-2.5 ${
                    msg.role === "user" ? "justify-end" : "justify-start"
                  }`}
                >
                  {msg.role === "assistant" && (
                    <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-2xs">
                      <Bot className="h-3.5 w-3.5" />
                    </div>
                  )}
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 shadow-2xs ${
                      msg.role === "user"
                        ? "bg-gradient-to-br from-indigo-600 to-violet-600 text-white text-[13px] leading-relaxed"
                        : "bg-muted/70 border border-border/60 text-foreground"
                    }`}
                  >
                    {msg.role === "assistant" ? (
                      <FormattedMessage
                        content={msg.content}
                        videoUrl={lesson.videoUrl}
                      />
                    ) : (
                      msg.content
                    )}
                  </div>
                  {msg.role === "user" && (
                    <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                      <User className="h-3.5 w-3.5" />
                    </div>
                  )}
                </div>
              ))}
              {loading && (
                <div className="flex items-center gap-2.5">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-600 to-violet-600 text-white">
                    <Bot className="h-3.5 w-3.5" />
                  </div>
                  <div className="flex items-center gap-2 rounded-2xl border border-border/60 bg-muted/60 px-3.5 py-2.5 text-xs text-muted-foreground">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                    Searching transcript &amp; thinking...
                  </div>
                </div>
              )}
              <div ref={bottomRef} />
            </div>
          )}
      </div>

        {/* Chat Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            askQuestion(question);
          }}
          className="flex shrink-0 items-center gap-2 border-t border-border/60 bg-muted/20 p-3"
        >
          <Input
            placeholder="Ask a question about this lesson..."
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            disabled={loading}
            className="h-10 rounded-xl bg-background text-xs border-border/70 focus-visible:ring-primary"
          />
          <Button
            type="submit"
            size="icon"
            className="h-10 w-10 shrink-0 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-xs hover:opacity-95"
            disabled={loading || !question.trim()}
            aria-label="Send question"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </Button>
        </form>
      </div>
    </MagicCard>
  );
}
