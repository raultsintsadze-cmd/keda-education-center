import "server-only";
import { createAnthropic } from "@ai-sdk/anthropic";
import { gateway, type LanguageModel } from "ai";

export const MADO_LIMITS = {
  maxMessageChars: 500,
  maxConversationMessages: 20,
  maxOutputTokens: 700,
  perIpPer10Min: 20,
  perSessionPerDay: 60,
};

/** Mado is shown only when a provider key is configured. */
export function madoConfigured(): boolean {
  const provider = (process.env.AI_PROVIDER ?? "anthropic").toLowerCase();
  if (provider === "gateway") return Boolean(process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN);
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

export function madoModel(): LanguageModel {
  const provider = (process.env.AI_PROVIDER ?? "anthropic").toLowerCase();
  if (provider === "gateway") {
    return gateway(process.env.AI_MODEL || "anthropic/claude-opus-5.5");
  }
  const anthropic = createAnthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  return anthropic(process.env.AI_MODEL || "claude-opus-5-5");
}
