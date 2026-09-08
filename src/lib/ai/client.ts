import { GoogleGenAI } from "@google/genai";

const globalForGenAI = globalThis as unknown as { genAI: GoogleGenAI | undefined };

export const genAI =
  globalForGenAI.genAI ?? new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

if (process.env.NODE_ENV !== "production") globalForGenAI.genAI = genAI;

/**
 * "gemini-flash-latest" always resolves to Google's current flash-tier model —
 * fast and free-tier friendly, picked for cost over the heavier "pro" tier.
 */
export const AI_TUTOR_MODEL = "gemini-flash-latest";
