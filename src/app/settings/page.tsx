"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Loader2,
  Puzzle,
  RefreshCw,
  Save,
  Settings,
  WifiOff,
} from "lucide-react";
import { toast } from "sonner";
import { DEFAULT_SETTINGS, type AppSettings } from "@/types/lesson";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";

interface HealthState {
  ok: boolean;
  models: string[];
  modelAvailable: boolean;
  error?: string;
}

export default function SettingsPage() {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [health, setHealth] = useState<HealthState | null>(null);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);

  const checkHealth = React.useCallback(async () => {
    setTesting(true);
    try {
      const res = await fetch("/api/health", { cache: "no-store" });
      const data = await res.json();
      if (data.settings) setSettings(data.settings);
      if (data.ollama) setHealth(data.ollama);
    } catch {
      setHealth({
        ok: false,
        models: [],
        modelAvailable: false,
        error: "Failed to reach LearnMate AI backend.",
      });
    } finally {
      setTesting(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/health", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data.settings) setSettings(data.settings);
        if (data.ollama) setHealth(data.ollama);
      })
      .catch(() => {
        if (!active) return;
        setHealth({
          ok: false,
          models: [],
          modelAvailable: false,
          error: "Failed to reach LearnMate AI backend.",
        });
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save settings");
      setSettings(data.settings);
      toast.success("Settings saved");
      await checkHealth();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <Settings className="h-6 w-6 text-primary" />
          Settings &amp; Setup
        </h1>
        <p className="text-sm text-muted-foreground">
          Configure your local Ollama runtime and Chrome extension connection.
        </p>
      </div>

      {/* Ollama Connection Status */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base">Local Ollama Runtime</CardTitle>
              <CardDescription>
                LearnMate AI runs 100% locally using Ollama without paid APIs.
              </CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={checkHealth}
              disabled={testing}
            >
              {testing ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
              )}
              Test Connection
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {health && (
            <Alert variant={health.ok ? "default" : "destructive"}>
              {health.ok ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              ) : (
                <WifiOff className="h-4 w-4" />
              )}
              <AlertTitle>
                {health.ok ? "Ollama is running" : "Ollama is not reachable"}
              </AlertTitle>
              <AlertDescription className="text-xs space-y-1">
                {health.ok ? (
                  <>
                    <p>
                      Available models:{" "}
                      {health.models.length > 0
                        ? health.models.join(", ")
                        : "None pulled yet"}
                    </p>
                    {!health.modelAvailable && (
                      <p className="text-amber-600 dark:text-amber-400">
                        Configured model{" "}
                        <code>{settings.ollamaModel}</code> was not found. Run:{" "}
                        <code>ollama pull {settings.ollamaModel}</code>
                      </p>
                    )}
                  </>
                ) : (
                  <p>
                    {health.error} Install Ollama from{" "}
                    <a
                      href="https://ollama.com"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline"
                    >
                      ollama.com
                    </a>{" "}
                    and run <code>ollama pull qwen3:1.7b</code>.
                  </p>
                )}
              </AlertDescription>
            </Alert>
          )}

          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium">Ollama Base URL</label>
              <Input
                value={settings.ollamaBaseUrl}
                onChange={(e) =>
                  setSettings((s) => ({ ...s, ollamaBaseUrl: e.target.value }))
                }
                placeholder="http://127.0.0.1:11434"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium">
                AI Model (Recommended: qwen3:1.7b for 8 GB RAM)
              </label>
              <Input
                value={settings.ollamaModel}
                onChange={(e) =>
                  setSettings((s) => ({ ...s, ollamaModel: e.target.value }))
                }
                placeholder="qwen3:1.7b"
              />
              {health?.models && health.models.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {health.models.map((m) => (
                    <Badge
                      key={m}
                      variant="secondary"
                      className="cursor-pointer hover:bg-primary hover:text-primary-foreground"
                      onClick={() =>
                        setSettings((s) => ({ ...s, ollamaModel: m }))
                      }
                    >
                      {m}
                    </Badge>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium">
                Transcript Chunk Size (characters)
              </label>
              <Input
                type="number"
                min={1000}
                max={12000}
                value={settings.chunkMaxChars}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    chunkMaxChars: Number(e.target.value) || 3500,
                  }))
                }
              />
            </div>

            <Button type="submit" disabled={saving}>
              {saving ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <Save className="mr-1.5 h-4 w-4" />
              )}
              Save Settings
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Chrome Extension Setup */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Puzzle className="h-4 w-4 text-primary" />
            Chrome Extension (Manifest V3)
          </CardTitle>
          <CardDescription>
            Load the LearnMate AI extension in Developer Mode to capture YouTube
            captions automatically.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-xs text-muted-foreground space-y-2 leading-relaxed">
          <ol className="list-decimal list-inside space-y-1.5">
            <li>
              Open Google Chrome and navigate to{" "}
              <code className="rounded bg-muted px-1.5 py-0.5 text-foreground">
                chrome://extensions
              </code>
            </li>
            <li>
              Enable <strong>Developer mode</strong> in the top-right corner.
            </li>
            <li>
              Click <strong>Load unpacked</strong> and select the{" "}
              <code className="rounded bg-muted px-1.5 py-0.5 text-foreground">
                extension/
              </code>{" "}
              folder in your LearnMate AI project directory.
            </li>
            <li>
              Open any YouTube video with captions, click the{" "}
              <strong>LearnMate AI</strong> extension icon, and click{" "}
              <strong>Start Learning</strong>.
            </li>
          </ol>
        </CardContent>
      </Card>
    </div>
  );
}
