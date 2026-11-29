const {
  GoogleGenerativeAI,
  HarmCategory,
  HarmBlockThreshold,
} = require("@google/generative-ai");

const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
const genAI = new GoogleGenerativeAI(apiKey);

const MODEL_NAMES = [
  "gemini-3.1-flash-lite",
  "gemini-3.5-flash",
  "gemini-flash-latest",
];

const generationConfig = {
  temperature: 1,
  topP: 0.95,
  topK: 64,
  maxOutputTokens: 8192,
  responseMimeType: "text/plain",
};

const safetySettings = [
  {
    category: HarmCategory.HARM_CATEGORY_HARASSMENT,
    threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
  },
  {
    category: HarmCategory.HARM_CATEGORY_HATE_SPEECH,
    threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
  },
  {
    category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
    threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
  },
  {
    category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
    threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
  },
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const isRetryable = (error) =>
  /503|429|high demand|overloaded|timeout|fetch failed|network/i.test(
    String(error?.message || "")
  );

const getModel = (modelName) =>
  genAI.getGenerativeModel(
    { model: modelName, generationConfig, safetySettings },
    { timeout: 45000 }
  );

export const generateAIContent = async (prompt) => {
  let lastError;

  for (const modelName of MODEL_NAMES) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const result = await getModel(modelName).generateContent(prompt);
        return result.response.text();
      } catch (error) {
        lastError = error;
        if (!isRetryable(error)) break;
        if (attempt < 2) await sleep(1500);
      }
    }
  }

  console.error("All Gemini models failed:", lastError);
  throw new Error(
    "AI service is busy right now. Please try again in a moment."
  );
};

export const parseAIJson = (text) => {
  const cleaned = String(text || "")
    .replace(/```(?:json)?/gi, "")
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const arrayStart = cleaned.indexOf("[");
    const arrayEnd = cleaned.lastIndexOf("]");
    if (arrayStart !== -1 && arrayEnd > arrayStart) {
      return JSON.parse(cleaned.slice(arrayStart, arrayEnd + 1));
    }

    const objectStart = cleaned.indexOf("{");
    const objectEnd = cleaned.lastIndexOf("}");
    if (objectStart !== -1 && objectEnd > objectStart) {
      return JSON.parse(cleaned.slice(objectStart, objectEnd + 1));
    }

    throw new Error("AI returned an invalid JSON response. Please try again.");
  }
};

export const chatSession = {
  sendMessage: async (prompt) => {
    const text = await generateAIContent(prompt);
    return { response: { text: () => text } };
  },
};
