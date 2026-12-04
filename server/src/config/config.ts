import dotenv from "dotenv";
import path from "path";

dotenv.config();

export const config = {
  port: process.env.PORT || 3000,
  groqApiKey: process.env.GROQ_API_KEY,
  groqApiUrl: "https://api.groq.com/openai/v1/chat/completions",
  geminiApiKey: process.env.GEMINI_API_KEY?.trim(),
  geminiApiUrl:
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash-lite:generateContent",
  wordsFilePath: path.join(__dirname, "../../src/words.json"),
};
