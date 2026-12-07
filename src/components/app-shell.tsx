"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  CheckCircle2,
  HelpCircle,
  LayoutDashboard,
  Menu,
  MessageSquareText,
  Moon,
  Settings,
  Sun,
  WifiOff,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LearnMateLogo } from "@/components/learnmate-logo";

interface HealthResponse {
  ollama?: {
    ok: boolean;
    configuredModel: string;
    modelAvailable: boolean;
  };
}

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/lessons", label: "My Lessons", icon: BookOpen },
  { href: "/tutor", label: "AI Tutor", icon: MessageSquareText },
  { href: "/quizzes", label: "Quizzes", icon: HelpCircle },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [ollamaOnline, setOllamaOnline] = useState<boolean | null>(null);
  const [modelName, setModelName] = useState("qwen3:1.7b");
  const [dark, setDark] = useState(false);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
  }

  useEffect(() => {
    let active = true;
    fetch("/api/health")
      .then((r) => r.json())
      .then((data: HealthResponse) => {
        if (!active) return;
        setOllamaOnline(Boolean(data.ollama?.ok));
        if (data.ollama?.configuredModel) {
          setModelName(data.ollama.configuredModel);
        }
      })
      .catch(() => {
        if (active) setOllamaOnline(false);
      });
    return () => {
      active = false;
    };
  }, [pathname]);

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-2 py-1">
          <Link
            href="/"
            className="flex items-center gap-2.5"
            onClick={() => setMobileOpen(false)}
          >
            <LearnMateLogo size={36} className="drop-shadow-xs" />
            <div>
              <div className="font-semibold tracking-tight text-foreground">
                LearnMate AI
              </div>
              <p className="text-[11px] text-muted-foreground">
                Local Learning Companion
              </p>
            </div>
          </Link>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-muted-foreground"
            onClick={toggleTheme}
            aria-label="Toggle theme"
          >
            {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
        </div>

        <nav className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="rounded-xl border bg-muted/40 p-3 text-xs space-y-2">
        <div className="flex items-center justify-between">
          <span className="font-medium text-foreground">Local AI (Ollama)</span>
          {ollamaOnline === null ? (
            <Badge variant="secondary" className="text-[10px]">
              Checking...
            </Badge>
          ) : ollamaOnline ? (
            <Badge className="bg-emerald-600/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 text-[10px]">
              <CheckCircle2 className="mr-1 h-3 w-3" />
              Online
            </Badge>
          ) : (
            <Badge variant="destructive" className="text-[10px]">
              <WifiOff className="mr-1 h-3 w-3" />
              Offline
            </Badge>
          )}
        </div>
        <div className="flex items-center justify-between text-muted-foreground">
          <span>Model</span>
          <code className="rounded bg-background px-1.5 py-0.5 font-mono text-[11px]">
            {modelName}
          </code>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background text-foreground flex">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 border-r border-border/70 bg-sidebar/95 backdrop-blur-md z-30">
        {SidebarContent}
      </aside>

      {/* Mobile Header */}
      <div className="md:hidden fixed top-0 inset-x-0 h-14 border-b bg-card/90 backdrop-blur-sm z-40 flex items-center justify-between px-4">
        <Link href="/" className="flex items-center gap-2 font-semibold">
          <LearnMateLogo size={28} />
          <span>LearnMate AI</span>
        </Link>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-label="Toggle Menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </Button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden fixed inset-0 z-30 pt-14 bg-background/95 backdrop-blur-sm">
          {SidebarContent}
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 md:pl-64 pt-14 md:pt-0 min-h-screen">
        <div className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">{children}</div>
      </main>
    </div>
  );
}
