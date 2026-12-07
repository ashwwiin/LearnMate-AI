"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { BookOpen, Search } from "lucide-react";
import { toast } from "sonner";
import type { Lesson } from "@/types/lesson";
import {
  idbDeleteLesson,
  idbGetAllLessons,
  idbSyncLessons,
} from "@/lib/indexeddb";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { LessonCard } from "@/components/lesson-card";
import { NewLessonDialog } from "@/components/new-lesson-dialog";

export default function LessonsPage() {
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [loading, setLoading] = useState(true);

  const loadLessons = useCallback(async () => {
    try {
      const cached = await idbGetAllLessons();
      if (cached.length > 0) setLessons(cached);

      const res = await fetch("/api/lessons", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        const serverLessons = Array.isArray(data.lessons) ? data.lessons : [];
        setLessons(serverLessons);
        await idbSyncLessons(serverLessons);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLessons();
  }, [loadLessons]);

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
    return lessons.filter((l) => {
      if (statusFilter !== "all" && l.status !== statusFilter) return false;
      if (!q) return true;
      return (
        l.title.toLowerCase().includes(q) ||
        l.summary.toLowerCase().includes(q) ||
        l.notes?.mainTopics?.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [lessons, search, statusFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <BookOpen className="h-6 w-6 text-primary" />
            My Lessons
          </h1>
          <p className="text-sm text-muted-foreground">
            Browse, search, and manage all your saved study notes.
          </p>
        </div>
        <NewLessonDialog
          onCreated={(lesson) =>
            setLessons((prev) => [
              lesson,
              ...prev.filter((p) => p.id !== lesson.id),
            ])
          }
        />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by title, summary, or topic..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8"
          />
        </div>
        <Select
          value={statusFilter}
          onValueChange={(v) => v && setStatusFilter(v)}
        >
          <SelectTrigger className="w-full sm:w-44">
            <SelectValue placeholder="Filter status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="completed">Ready</SelectItem>
            <SelectItem value="processing">Processing</SelectItem>
            <SelectItem value="failed">Failed</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading lessons...</p>
      ) : filtered.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            No lessons found.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((lesson) => (
            <LessonCard
              key={lesson.id}
              lesson={lesson}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}
    </div>
  );
}
