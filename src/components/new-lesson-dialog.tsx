"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ShimmerButton } from "@/components/ui/shimmer-button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { idbPutLesson } from "@/lib/indexeddb";
import type { Lesson } from "@/types/lesson";

const SAMPLE_TRANSCRIPT = `[00:05] Welcome to this React Hooks tutorial. Today we will learn how useState and useEffect work in functional components.
[00:28] First, let's talk about useState. State allows a React component to remember information between renders, such as form inputs or counters.
[00:55] You call useState with an initial value, and it returns an array with two items: the current state value and a setter function.
[01:30] For example, const [count, setCount] = useState(0) creates a count variable starting at zero. Calling setCount(count + 1) triggers a re-render.
[02:10] Next, let's look at useEffect. useEffect lets you synchronize a component with an external system, such as fetching data from an API or setting up event listeners.
[02:45] The second argument to useEffect is the dependency array. An empty array means the effect runs only once after the initial mount.
[03:15] Key takeaway: never call hooks inside loops or conditions; always call them at the top level of your React component.`;

function parseTimestampedText(raw: string) {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  return lines.map((line, index) => {
    const match = line.match(/^\[(\d{1,2}):(\d{2})(?::(\d{2}))?\]\s*(.*)$/);
    if (match) {
      let seconds = 0;
      if (match[3]) {
        seconds =
          Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]);
      } else {
        seconds = Number(match[1]) * 60 + Number(match[2]);
      }
      return {
        startTime: seconds,
        text: match[4] || line,
      };
    }
    return {
      startTime: index * 20,
      text: line,
    };
  });
}

function extractYouTubeId(url: string): string {
  try {
    const u = new URL(url);
    const v = u.searchParams.get("v");
    if (v) return v;
    if (u.hostname.includes("youtu.be")) {
      return u.pathname.replace("/", "") || `manual_${Date.now()}`;
    }
  } catch {
    // ignore
  }
  return `manual_${Date.now()}`;
}

export function NewLessonDialog({
  onCreated,
}: {
  onCreated?: (lesson: Lesson) => void;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [transcriptText, setTranscriptText] = useState("");
  const [loading, setLoading] = useState(false);

  function loadSample() {
    setTitle("React Hooks Fundamentals (useState & useEffect)");
    setVideoUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
    setTranscriptText(SAMPLE_TRANSCRIPT);
  }

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !transcriptText.trim()) {
      toast.error("Please provide a lesson title and transcript text.");
      return;
    }

    setLoading(true);
    try {
      const segments = parseTimestampedText(transcriptText);
      const videoId = videoUrl.trim()
        ? extractYouTubeId(videoUrl.trim())
        : `manual_${Date.now()}`;

      const res = await fetch("/api/notes/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          videoId,
          title: title.trim(),
          videoUrl: videoUrl.trim() || "https://www.youtube.com",
          sourcePlatform: "youtube",
          forceRegenerate: true,
          transcript: segments,
        }),
      });

      const data = await res.json();
      if (!res.ok || data.status === "error") {
        throw new Error(data.error || "Failed to generate notes");
      }

      if (data.lesson) {
        await idbPutLesson(data.lesson);
        onCreated?.(data.lesson);
        toast.success("Structured study notes generated!");
        setOpen(false);
        setTitle("");
        setVideoUrl("");
        setTranscriptText("");
        router.push(`/lessons/${data.lesson.id}`);
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to generate notes"
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <ShimmerButton
        onClick={() => setOpen(true)}
        className="h-9 px-4 text-xs font-semibold shadow-sm"
        background="linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)"
      >
        <Plus className="mr-1.5 h-3.5 w-3.5" />
        New Lesson
      </ShimmerButton>
      <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            Import Transcript & Generate Notes
          </DialogTitle>
          <DialogDescription>
            Use the Chrome extension on YouTube for automatic capture, or paste
            a timestamped transcript below to test local note generation.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleGenerate} className="space-y-4">
          <div className="flex justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={loadSample}
              disabled={loading}
            >
              Load Sample Lesson
            </Button>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium">Lesson Title</label>
            <Input
              placeholder="e.g., React Hooks Tutorial"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={loading}
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium">
              YouTube URL (optional)
            </label>
            <Input
              placeholder="https://www.youtube.com/watch?v=..."
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              disabled={loading}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium">
              Transcript (supports [MM:SS] prefixes)
            </label>
            <Textarea
              rows={7}
              placeholder="[00:15] Today we will learn about..."
              value={transcriptText}
              onChange={(e) => setTranscriptText(e.target.value)}
              disabled={loading}
              required
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setOpen(false)}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Generating with Ollama...
                </>
              ) : (
                "Generate Notes"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
    </>
  );
}
