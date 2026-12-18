"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError, fallbackMessage } from "@/lib/api";
import { fetchWithWake } from "@/lib/wake";
import type { MealReading } from "@/lib/meal-breakdown";
import type { AiConversation, AiConversationSummary, PlanExplanation, ProgressInsights, Saved } from "@/lib/types";

/** Whether the server has the AI coach switched on. Everything AI hides when it isn't. */
const statusQuery = (enabled: boolean) => ({
  queryKey: ["ai", "status"],
  queryFn: () => api<{ enabled: boolean; engine?: AiEngine; chatEngine?: AiEngine; photoEngine?: "claude" | "ollama" | null }>("/ai/status"),
  enabled,
  staleTime: 10 * 60_000,
});

export function useAiStatus(enabled = true) {
  return useQuery({ ...statusQuery(enabled), select: (r) => r.enabled });
}

/**
 * Which engine answers: "free" (FitForge's built-in coach, from the person's own data), "ollama"
 * (a free AI model running locally) or "claude" (optional, paid). The plan and progress cards and
 * the AI Coach chat can use different engines.
 */
export type AiEngine = "free" | "ollama" | "claude";

export function useAiEngine(feature: "cards" | "chat" = "cards"): AiEngine | undefined {
  return useQuery({ ...statusQuery(true), select: (r) => (feature === "chat" ? (r.chatEngine ?? r.engine) : r.engine) }).data;
}

/** The server engine that reads meal photos, or null when the app reads them itself in the browser. */
export function usePhotoEngine() {
  return useQuery({ ...statusQuery(true), select: (r) => (r.enabled ? (r.photoEngine ?? null) : null) });
}

// ---- Plan explainer ----

const planKey = (planId: string) => ["ai", "plan", planId];

export function usePlanExplanation(planId: string, enabled = true) {
  return useQuery({
    queryKey: planKey(planId),
    queryFn: () => api<{ explanation: Saved<PlanExplanation> | null }>(`/ai/plans/${planId}/explanation`).then((r) => r.explanation),
    enabled,
  });
}

export function useExplainPlan(planId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api<{ explanation: Saved<PlanExplanation> }>(`/ai/plans/${planId}/explanation`, { method: "POST" }),
    onSuccess: ({ explanation }) => queryClient.setQueryData(planKey(planId), explanation),
  });
}

// ---- Progress intelligence ----

const progressKey = (memberId?: string) => ["ai", "progress", memberId ?? "me"];

export function useProgressInsights(memberId?: string, enabled = true) {
  return useQuery({
    queryKey: progressKey(memberId),
    queryFn: () =>
      api<{ insights: Saved<ProgressInsights> | null }>(`/ai/progress${memberId ? `?member=${memberId}` : ""}`).then((r) => r.insights),
    enabled,
  });
}

export function useAnalyseProgress(memberId?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      api<{ insights: Saved<ProgressInsights> }>("/ai/progress", { method: "POST", body: memberId ? { member: memberId } : {} }),
    onSuccess: ({ insights }) => queryClient.setQueryData(progressKey(memberId), insights),
  });
}

// ---- Meal reader ----

const MEAL_WAIT_MS = 20_000;

/**
 * Asks the AI model (Claude only) what a typed meal contains. Fails if it can't answer, or takes
 * too long: the app has its own reader, so nobody should be kept waiting.
 */
export function useReadMeal() {
  return useMutation({
    mutationFn: async (text: string) => {
      const tooLong = new Promise<never>((_, reject) => setTimeout(() => reject(new Error("The AI reader took too long")), MEAL_WAIT_MS));
      const answer = api<{ reading: MealReading | null }>("/ai/meal", { method: "POST", body: { text } });
      const { reading } = await Promise.race([answer, tooLong]);
      if (!reading) throw new Error("The AI reader isn't available");
      return reading;
    },
  });
}

/** Asks the server's photo engine what a meal photo shows (names and counts only). Same rules as above. */
export function useReadMealPhoto() {
  return useMutation({
    mutationFn: async (image: string) => {
      const tooLong = new Promise<never>((_, reject) => setTimeout(() => reject(new Error("The AI reader took too long")), 30_000));
      const answer = api<{ reading: MealReading | null }>("/ai/meal-photo", { method: "POST", body: { image } });
      const { reading } = await Promise.race([answer, tooLong]);
      if (!reading) throw new Error("The AI reader isn't available");
      return reading;
    },
  });
}

// ---- AI assistant ----

const CONVERSATIONS = ["ai", "conversations"];

export function useConversations(enabled = true) {
  return useQuery({
    queryKey: CONVERSATIONS,
    queryFn: () => api<{ conversations: AiConversationSummary[] }>("/ai/conversations").then((r) => r.conversations),
    enabled,
  });
}

export function useConversation(id: string | null) {
  return useQuery({
    queryKey: [...CONVERSATIONS, id],
    queryFn: () => api<{ conversation: AiConversation }>(`/ai/conversations/${id}`).then((r) => r.conversation),
    enabled: !!id,
  });
}

export function useDeleteConversation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/ai/conversations/${id}`, { method: "DELETE" }),
    onSuccess: (_r, id) => {
      queryClient.setQueryData<AiConversationSummary[]>(CONVERSATIONS, (list) => list?.filter((c) => c.id !== id));
      queryClient.removeQueries({ queryKey: [...CONVERSATIONS, id] });
    },
  });
}

export type ChatEvent =
  | { type: "start"; conversationId: string }
  | { type: "text"; text: string }
  | { type: "done"; conversationId: string }
  | { type: "error"; message: string };

async function postChat(body: { message: string; conversationId?: string }, signal: AbortSignal) {
  const send = () =>
    fetchWithWake("/api/ai/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal });
  let res = await send();
  // The sign-in lasts 15 minutes; renew it once and ask again.
  if (res.status === 401 && (await fetchWithWake("/api/auth/refresh", { method: "POST" })).ok) res = await send();
  if (!res.ok || !res.body) {
    const data = await res.json().catch(() => null);
    throw new ApiError(res.status, data?.message ?? fallbackMessage(res.status));
  }
  return res.body;
}

/**
 * Sends one message to the assistant and calls `onEvent` for each piece of the streamed answer.
 * Resolves when the answer is complete (or failed: an "error" event says why).
 */
export async function streamChat(
  body: { message: string; conversationId?: string },
  onEvent: (event: ChatEvent) => void,
  signal: AbortSignal,
) {
  const reader = (await postChat(body, signal)).pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;
    // Server-sent events are separated by a blank line.
    let boundary;
    while ((boundary = buffer.indexOf("\n\n")) !== -1) {
      const chunk = buffer.slice(0, boundary);
      buffer = buffer.slice(boundary + 2);
      if (chunk.startsWith("data: ")) onEvent(JSON.parse(chunk.slice(6)) as ChatEvent);
    }
  }
}

/** Call after a chat turn so the list (titles, order) and the open conversation refresh. */
export function useRefreshConversations() {
  const queryClient = useQueryClient();
  return (id?: string) => {
    queryClient.invalidateQueries({ queryKey: CONVERSATIONS, exact: true });
    if (id) queryClient.invalidateQueries({ queryKey: [...CONVERSATIONS, id] });
  };
}
