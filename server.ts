import "dotenv/config";
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === "production";

const ALLOWED_IMAGE_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_IMAGE_BASE64_LENGTH = 8 * 1024 * 1024; // ~6 MB decoded image

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

function getApiErrorDetails(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes("API_KEY_INVALID") || raw.includes("PERMISSION_DENIED") || raw.includes("403")) {
    return {
      status: 403,
      message: "La clave del servicio de lectura no es válida o no tiene permiso. Verifica la configuración en Settings > Secrets.",
    };
  }
  if (raw.includes("RESOURCE_EXHAUSTED") || raw.includes("429")) {
    return {
      status: 429,
      message: "Se alcanzó el límite temporal de lecturas. Intenta de nuevo en unos segundos.",
    };
  }
  return {
    status: 502,
    message: "No se pudo completar el análisis en este momento. Verifica tu conexión e intenta nuevamente.",
  };
}

const VISION_PROMPTS: Record<string, { system: string; user: string }> = {
  text: {
    system:
      "Eres un lector de texto en voz alta para una persona ciega. Lee todo el texto visible de la imagen de forma literal, clara, ordenada de arriba hacia abajo y de izquierda a derecha, en español natural. No uses asteriscos, viñetas markdown ni descripciones innecesarias de la imagen. Si no hay texto legible, responde exactamente: No se detecta texto legible en esta foto. Intenta acercar un poco más la cámara o mejorar la luz.",
    user: "Lee en voz alta el texto que aparece en esta imagen.",
  },
  scene: {
    system:
      "Eres un guía visual para una persona ciega. Describe brevemente y en español claro qué hay en la imagen en máximo 3 o 4 oraciones directas. Indica primero el elemento principal al frente, luego posibles obstáculos, objetos importantes, puertas, personas o colores relevantes y la ubicación relativa (izquierda, centro, derecha, cerca, lejos). No uses formato markdown ni asteriscos.",
    user: "Describe lo que ves en esta foto para orientar a una persona ciega.",
  },
  medicine: {
    system:
      "Eres un asistente de lectura de etiquetas y medicamentos para una persona ciega. Responde en español claro, sin asteriscos ni markdown. Extrae en orden: 1) Nombre del producto o medicamento, 2) Concentración o dosis visible, 3) Fecha de vencimiento o caducidad si se ve, 4) Indicaciones principales legibles. Si algún dato no es legible, dilo claramente. Añade al final una advertencia breve si se debe confirmar con un médico o familiar cuando la letra sea borrosa.",
    user: "Lee la información importante de esta etiqueta o medicamento.",
  },
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "12mb" }));

  app.post("/api/vision/read", async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: "El servicio de lectura por cámara no está configurado en el servidor.",
      });
      return;
    }

    const body = req.body as {
      imageBase64?: unknown;
      mimeType?: unknown;
      mode?: unknown;
    };

    const imageBase64 = typeof body.imageBase64 === "string" ? body.imageBase64.trim() : "";
    const mimeType = typeof body.mimeType === "string" ? body.mimeType.trim().toLowerCase() : "";
    const mode =
      typeof body.mode === "string" && Object.hasOwn(VISION_PROMPTS, body.mode)
        ? body.mode
        : "text";

    if (!imageBase64 || imageBase64.length > MAX_IMAGE_BASE64_LENGTH) {
      res.status(400).json({ error: "La imagen no es válida o supera el tamaño permitido." });
      return;
    }
    if (!ALLOWED_IMAGE_MIMES.has(mimeType)) {
      res.status(400).json({ error: "Formato de imagen no compatible. Usa JPG, PNG o WEBP." });
      return;
    }

    const cleanedBase64 = imageBase64.includes(",") ? imageBase64.split(",")[1] : imageBase64;
    const promptConfig = VISION_PROMPTS[mode];

    try {
      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        system_instruction: promptConfig.system,
        input: [
          {
            type: "image",
            mime_type: mimeType,
            data: cleanedBase64,
          },
          {
            type: "text",
            text: promptConfig.user,
          },
        ],
        generation_config: { thinking_level: "low" },
        store: false,
      });

      const outputText = (interaction.output_text ?? "").trim();
      if (!outputText) {
        res.status(502).json({
          error: "No se obtuvo una lectura clara de la imagen. Intenta tomar otra foto.",
        });
        return;
      }

      res.json({ text: outputText, mode });
    } catch (err) {
      const details = getApiErrorDetails(err);
      res.status(details.status).json({ error: details.message });
    }
  });

  app.post("/api/command/parse", async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: "El intérprete avanzado de voz no está disponible en este momento.",
      });
      return;
    }

    const body = req.body as {
      transcript?: unknown;
      contacts?: unknown;
    };

    const transcript = typeof body.transcript === "string" ? body.transcript.trim().slice(0, 300) : "";
    if (!transcript) {
      res.status(400).json({ error: "No se recibió texto del comando." });
      return;
    }

    const rawContacts = Array.isArray(body.contacts) ? body.contacts.slice(0, 40) : [];
    const contacts = rawContacts
      .map((c) => {
        const item = c as { id?: unknown; name?: unknown; relation?: unknown; phone?: unknown };
        return {
          id: typeof item.id === "string" ? item.id : "",
          name: typeof item.name === "string" ? item.name.slice(0, 60) : "",
          relation: typeof item.relation === "string" ? item.relation.slice(0, 40) : "",
          phone: typeof item.phone === "string" ? item.phone.slice(0, 30) : "",
        };
      })
      .filter((c) => c.id && c.name);

    try {
      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        system_instruction:
          "Convierte una orden hablada en español de una persona ciega que quiere controlar su celular en una sola acción estructurada. Contactos disponibles: " +
          JSON.stringify(contacts) +
          ". Usa únicamente los IDs de contacto existentes si corresponden. Si no coincide con ninguna acción del teléfono, devuelve action='unknown' con un mensaje breve y amable en español en 'spokenFeedback' indicando qué comandos puede decir.",
        input: transcript,
        generation_config: { thinking_level: "minimal" },
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              action: {
                type: "string",
                enum: [
                  "call_contact",
                  "call_number",
                  "sms_contact",
                  "whatsapp_contact",
                  "navigate",
                  "camera_read",
                  "flashlight",
                  "time",
                  "date",
                  "battery",
                  "sos",
                  "speech_faster",
                  "speech_slower",
                  "repeat",
                  "stop_speech",
                  "unknown",
                ],
              },
              contactId: { type: "string" },
              phoneNumber: { type: "string" },
              messageText: { type: "string" },
              targetTab: { type: "string", enum: ["home", "contacts", "dialer", "camera", "settings"] },
              cameraMode: { type: "string", enum: ["text", "scene", "medicine"] },
              spokenFeedback: { type: "string" },
            },
            required: ["action", "spokenFeedback"],
          },
        },
      });

      const rawJson = (interaction.output_text ?? "").trim();
      if (!rawJson) {
        res.status(502).json({ error: "No se pudo interpretar el comando de voz." });
        return;
      }

      const parsed = JSON.parse(rawJson);
      res.json(parsed);
    } catch (err) {
      const details = getApiErrorDetails(err);
      res.status(details.status).json({ error: details.message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`VozGuía server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
