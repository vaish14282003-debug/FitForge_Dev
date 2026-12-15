"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUp, MessageSquare, MessagesSquare, Plus, Sparkles, Square, Trash2 } from "lucide-react";
import { AiBadge, AiOrb, generatedAgo } from "@/components/ai/ai-bits";
import { Markdown } from "@/components/ai/markdown";
import { SlidePill } from "@/components/motion/slide-pill";
import { useMotionPrefs } from "@/components/motion/use-motion-prefs";
import { EmptyState } from "@/components/stat-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { streamChat, useAiStatus, useConversation, useConversations, useDeleteConversation, useRefreshConversations } from "@/hooks/use-ai";
import { useSession } from "@/hooks/use-session";
import type { AiMessage } from "@/lib/types";
import { cn, firstName } from "@/lib/utils";

const SUGGESTIONS = [
  "How is my bench press progressing?",
  "What should I focus on this week?",
  "Give me a 10-minute warm-up for leg day",
  "Which exercises in my gym train the rear delts?",
];

type Shown = AiMessage & { streaming?: boolean; failed?: boolean };

export default function AiCoach() {
  const { data: session } = useSession();
  const status = useAiStatus();
  const conversations = useConversations(status.data === true);
  const [activeId, setActiveId] = useState<string | null>(null);
  const conversation = useConversation(activeId);
  const remove = useDeleteConversation();
  const refresh = useRefreshConversations();
  const { motion: animate } = useMotionPrefs();

  // The conversation as shown while (and right after) chatting, ahead of the saved copy.
  const [local, setLocal] = useState<{ id: string | null; messages: Shown[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState("");
  const [showList, setShowList] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  useEffect(() => () => abort.current?.abort(), []);

  const messages: Shown[] = local && local.id === activeId ? local.messages : (conversation.data?.messages ?? []);
  const lastText = messages.at(-1)?.content;
  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: animate ? "smooth" : "auto", block: "end" });
  }, [messages.length, lastText, animate]);

  if (status.isPending || !session) return null;
  if (status.data !== true) {
    return (
      <EmptyState icon={Sparkles} title="The AI coach isn't switched on yet">
        Your gym hasn&apos;t set up the AI coach on this server. Everything else works as usual.
      </EmptyState>
    );
  }

  const openConversation = (id: string | null) => {
    if (busy) abort.current?.abort();
    setActiveId(id);
    setLocal(null);
    setShowList(false);
  };

  async function send(text: string) {
    const message = text.trim();
    if (!message || busy) return;
    setDraft("");
    setBusy(true);
    const now = new Date().toISOString();
    let id = activeId;
    let reply = "";
    const base = messages.filter((m) => !m.failed);
    const show = (assistant: Partial<Shown>) =>
      setLocal({ id, messages: [...base, { role: "user", content: message, at: now }, { role: "assistant", content: reply, at: now, streaming: true, ...assistant }] });
    show({});

    const controller = new AbortController();
    abort.current = controller;
    try {
      await streamChat(
        { message, conversationId: activeId ?? undefined },
        (event) => {
          if (event.type === "start" && !id) {
            id = event.conversationId;
            setActiveId(id);
          } else if (event.type === "text") {
            reply += event.text;
          } else if (event.type === "error") {
            reply = event.message;
            show({ streaming: false, failed: true });
            return;
          }
          show({ streaming: event.type !== "done" });
        },
        controller.signal,
      );
    } catch (error) {
      if (controller.signal.aborted) {
        reply ||= "_Stopped._";
        show({ streaming: false });
      } else {
        reply = error instanceof Error ? error.message : "Something went wrong. Please try again.";
        show({ streaming: false, failed: true });
      }
    } finally {
      setBusy(false);
      refresh(id ?? undefined);
    }
  }

  const empty = messages.length === 0 && !conversation.isFetching;

  return (
    <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
      {/* Conversation list: a column on desktop, a toggled panel on phones. */}
      <aside className={cn("lg:block", showList ? "block" : "hidden")} aria-label="Your AI chats">
        <div className="lg:sticky lg:top-28">
          <Button className="w-full" onClick={() => openConversation(null)}>
            <Plus className="size-4" aria-hidden />
            New chat
          </Button>
          <h2 className="mt-6 mb-2 px-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">My AI chats</h2>
          {conversations.isPending ? (
            <div className="space-y-2">
              <Skeleton className="h-14 w-full rounded-2xl" />
              <Skeleton className="h-14 w-full rounded-2xl" />
            </div>
          ) : conversations.data?.length === 0 ? (
            <p className="px-1 text-sm text-muted-foreground">Your conversations will be saved here.</p>
          ) : (
            <ul className="isolate max-h-[60vh] space-y-1 overflow-y-auto pr-1">
              <AnimatePresence initial={false}>
                {conversations.data?.map((c, i) => (
                  <motion.li
                    key={c.id}
                    layout={animate}
                    initial={animate ? { opacity: 0, x: -14 } : false}
                    animate={{ opacity: 1, x: 0, transition: { delay: Math.min(i, 8) * 0.04 } }}
                    exit={animate ? { opacity: 0, x: -20, height: 0, marginTop: 0 } : undefined}
                    className="group relative"
                  >
                  <button
                    type="button"
                    onClick={() => openConversation(c.id)}
                    aria-current={c.id === activeId ? "true" : undefined}
                    className={cn(
                      "relative w-full rounded-2xl px-3 py-2.5 pr-10 text-left transition",
                      c.id !== activeId && "hover:bg-ink/[0.05]",
                    )}
                  >
                    {c.id === activeId && <SlidePill group="coach-chat" className="rounded-2xl bg-primary/10 ring-1 ring-primary/30" />}
                    <span className="block truncate text-sm font-medium">{c.title}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {generatedAgo(c.updatedAt)} · {c.messageCount} messages
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete "${c.title}"`}
                    onClick={() => {
                      remove.mutate(c.id);
                      if (c.id === activeId) openConversation(null);
                    }}
                    className="absolute top-1/2 right-2 grid size-8 -translate-y-1/2 place-items-center rounded-full text-muted-foreground opacity-0 transition group-hover:opacity-100 hover:bg-ink/10 hover:text-foreground focus-visible:opacity-100"
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          )}
        </div>
      </aside>

      <section className="flex min-h-[calc(100svh-12rem)] flex-col" aria-label="Chat with the AI coach">
        <div className="mb-4 flex items-center justify-between gap-3">
          <AiBadge chat>AI fitness coach</AiBadge>
          <Button variant="ghost" size="sm" className="lg:hidden" onClick={() => setShowList((v) => !v)} aria-expanded={showList}>
            <MessagesSquare className="size-4" aria-hidden />
            Chats
          </Button>
        </div>

        <div className="flex-1">
          {empty ? (
            <motion.div
              className="flex flex-col items-center py-10 text-center sm:py-16"
              initial={animate ? { opacity: 0, y: 24, filter: "blur(8px)" } : false}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)", transitionEnd: { filter: "none" } }}
              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            >
              <AiOrb className="size-28 sm:size-32" />
              <h1 className="font-display mt-8 text-4xl leading-tight font-bold sm:text-5xl">
                Hey {firstName(session.user.name)}, <span className="text-primary">ask your coach</span>
              </h1>
              <p className="mt-3 max-w-md text-muted-foreground">
                Answers use your own workouts, your plan and your gym&apos;s exercises. Not medical advice: for pain or injury, talk to your trainer or a doctor.
              </p>
              <div className="mt-8 grid w-full max-w-2xl gap-3 sm:grid-cols-2">
                {SUGGESTIONS.map((s, i) => (
                  <motion.button
                    key={s}
                    type="button"
                    onClick={() => send(s)}
                    initial={animate ? { opacity: 0, y: 14 } : false}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.25 + i * 0.07, type: "spring", stiffness: 160, damping: 20 }}
                    className="group flex items-start gap-3 rounded-2xl border border-ink/10 bg-ink/[0.03] p-4 text-left text-sm transition hover:border-primary/40 hover:bg-primary/[0.06]"
                  >
                    <MessageSquare className="mt-0.5 size-4 shrink-0 text-accent-text" aria-hidden />
                    {s}
                  </motion.button>
                ))}
              </div>
            </motion.div>
          ) : (
            <ol className="space-y-6 pb-4" aria-live="polite">
              {messages.map((m, i) => (
                <motion.li
                  key={`${activeId}-${i}`}
                  initial={animate ? { opacity: 0, y: 12 } : false}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, ease: "easeOut" }}
                  className={cn("flex gap-3", m.role === "user" && "justify-end")}
                >
                  {m.role === "assistant" && <AiOrb className="mt-1 size-8" thinking={m.streaming} />}
                  <div
                    className={cn(
                      "max-w-[85%] rounded-3xl px-5 py-3.5 text-[15px]",
                      m.role === "user"
                        ? "rounded-br-lg bg-primary text-primary-foreground"
                        : m.failed
                          ? "rounded-tl-lg border border-destructive/30 bg-destructive/10 text-destructive"
                          : "rounded-tl-lg border border-ink/10 bg-ink/[0.04]",
                    )}
                  >
                    {m.role === "user" ? (
                      <p className="whitespace-pre-wrap">{m.content}</p>
                    ) : m.streaming && !m.content ? (
                      <span className="flex items-center gap-1.5 py-1.5" aria-label="The coach is thinking">
                        {[0, 1, 2].map((d) => (
                          <span key={d} className="size-2 animate-bounce rounded-full bg-primary/80" style={{ animationDelay: `${d * 0.15}s` }} />
                        ))}
                      </span>
                    ) : (
                      <div className={cn(m.streaming && "ai-caret")}>
                        <Markdown text={m.content} />
                      </div>
                    )}
                  </div>
                </motion.li>
              ))}
            </ol>
          )}
          <div ref={bottom} />
        </div>

        {/* Composer: Enter sends, Shift+Enter adds a line. */}
        <form
          className="sticky bottom-24 mt-4 lg:bottom-6"
          onSubmit={(e) => {
            e.preventDefault();
            send(draft);
          }}
        >
          <div className="ai-border rounded-[28px]">
            <div className="flex items-end gap-2 rounded-[28px] bg-surface/90 p-2 pl-5 shadow-[0_20px_60px_-20px_rgba(0,0,0,0.8)] backdrop-blur-xl">
              <label htmlFor="coach-input" className="sr-only">
                Message the AI coach
              </label>
              <textarea
                id="coach-input"
                rows={1}
                value={draft}
                maxLength={2000}
                placeholder="Ask about your training, a lift, recovery…"
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    send(draft);
                  }
                }}
                className="max-h-40 min-h-11 flex-1 resize-none bg-transparent py-2.5 text-[15px] placeholder:text-muted-foreground/70 focus:outline-none [field-sizing:content]"
              />
              {busy ? (
                <Button type="button" size="icon" variant="outline" aria-label="Stop" onClick={() => abort.current?.abort()}>
                  <Square className="size-3.5 fill-current" aria-hidden />
                </Button>
              ) : (
                <Button type="submit" size="icon" aria-label="Send" disabled={!draft.trim()} className={cn(draft.trim() && "ready-pulse")}>
                  <ArrowUp className={cn("size-5 transition-transform", draft.trim() && "-translate-y-0.5")} aria-hidden />
                </Button>
              )}
            </div>
          </div>
        </form>
      </section>
    </div>
  );
}
