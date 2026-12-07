"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { MessageSquareText } from "lucide-react";
import type { Lesson, TutorMessage } from "@/types/lesson";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AiTutorPanel } from "@/components/ai-tutor-panel";

export default function TutorPage() {
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [messages, setMessages] = useState<TutorMessage[]>([]);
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
    fetch(`/api/tutor?lessonId=${encodeURIComponent(selectedId)}`, {
      cache: "no-store",
    })
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data.messages)) {
          setMessages(data.messages);
        } else {
          setMessages([]);
        }
      })
      .catch(() => setMessages([]));
  }, [selectedId]);

  const selectedLesson = lessons.find((l) => l.id === selectedId);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <MessageSquareText className="h-6 w-6 text-primary" />
            AI Tutor
          </h1>
          <p className="text-sm text-muted-foreground">
            Select a saved lesson and ask questions grounded in its transcript.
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
              Save a lesson first to chat with the AI Tutor.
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
        <AiTutorPanel
          key={`${selectedLesson.id}-${messages.length}`}
          lesson={selectedLesson}
          initialMessages={messages}
        />
      )}
    </div>
  );
}
