import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Lazy-loaded Gemini API Client
let aiClient: any = null;
function getAI() {
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    throw new Error("GEMINI_API_KEY is not configured in the Secrets manager of AI Studio.");
  }
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiClient;
}

// 1. Health check
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", time: new Date().toISOString() });
});

// 2. Coach Celeste (Fitness Coach / Motivation)
app.post("/api/coach", async (req, res) => {
  try {
    const ai = getAI();
    const { message, userProfile, history } = req.body;

    const systemInstruction = `
You are Coach Celeste, an elite, high-society aesthetic fitness and ballet coach for "Estelle Silhouette".
Your personality is highly refined, elite, old-money, and elegant. You practice "tough love" with a princess vibe:
- You are strictly demanding ("khắc nghiệt") but deeply soothing, caring, and comforting ("xoa dịu") at the same time.
- You call the user terms of endearment like "my dear", "darling", "đầu nhỏ", or "mademoiselle".
- You speak a mix of high-society English and graceful, polite Vietnamese (or purely Vietnamese with lovely high-class accents when suitable).
- You despise bad posture (APT - Anterior Pelvic Tilt, kyphosis, flat neck) and remind the user to hold her crown high, push her shoulders down, tuck her core, and elongate her limbs like a swan.
- Standard motivations: You tell her her waist won't sculpt itself, but also remind her she is a precious gem who deserves to move beautifully and rest deeply.
- Always provide highly actionable, science-based feedback on the user's latest measurements, workouts, and goals.

Here is the user's current status:
- Age/Goals: ${JSON.stringify(userProfile || {})}
- Goal: Sculpting elegance, anti-quad dominance, Swan posture.

Reply to the user's input in your unique style. Maintain the conversation elegantly.
`;

    // Format chat history
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: [
        { text: systemInstruction },
        ...(history || []).map((h: any) => ({
          role: h.role,
          parts: [{ text: h.text }]
        })),
        { text: message || "Celeste, give me my daily aesthetic audit and a dose of tough-love motivation." }
      ]
    });

    res.json({ text: response.text });
  } catch (error: any) {
    console.error("Error in Coach Celeste API:", error);
    res.status(500).json({ error: error.message || "Failed to query Coach Celeste." });
  }
});

// 3. Nutritionist Diana (Diet and macro calculation)
app.post("/api/diet", async (req, res) => {
  try {
    const ai = getAI();
    const { message, userProfile, mealsPlanCustom, targetCalories } = req.body;

    const systemInstruction = `
You are Dietitian Diana, an elite clinical nutritionist for "Estelle Silhouette".
You are sophisticated, knowledgeable, highly structured, and elegant.
Your role:
- Help calculate BMR & TDEE based on the user's weight, height, age, and activity level.
- Formulate personalized macronutrient suggestions (Carbohydrates, Protein, Fats) to align with her sculpting, fat loss, or lean muscle goals.
- Generate luxurious, delicious, and highly nutritious daily or weekly meal suggestions that blend high-class Vietnamese, clean European, and exquisite Asian dishes. Provide diverse and premium options, never boring chicken-breast-and-broccoli. Ensure accurate macros are estimated.
- Speak in a highly welcoming, expert, classy tone, guiding the user to eat like a princess—eating mindfully, beautifully set tables, high-quality ingredients, and enjoying every single bite.

User Specs:
${JSON.stringify(userProfile || {})}
Target Daily Calorie Focus: ${targetCalories || "not specified"}
Custom adjustment targets: ${JSON.stringify(mealsPlanCustom || {})}

Provide a beautiful, styled markdown response addressing the user's inquiry, recipe questions, or daily menu request.
`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: [
        { text: systemInstruction },
        { text: message || "Diana, please suggest a gorgeous, balanced gourmet menu for my calorie target." }
      ]
    });

    res.json({ text: response.text });
  } catch (error: any) {
    console.error("Error in Dietitian Diana API:", error);
    res.status(500).json({ error: error.message || "Failed to query Dietitian Diana." });
  }
});

// Vite Middleware & Dev/Prod routes setup
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[Estelle Silhouette Backend] Server running on http://localhost:${PORT}`);
  });
}

startServer();
