import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Set body limits since we are sending base64 images
  app.use(express.json({ limit: "20mb" }));
  app.use(express.urlencoded({ limit: "20mb", extended: true }));

  // API route for Gemini Image OCR Recognition
  app.post("/api/recognize", async (req, res) => {
    try {
      const { fileData, mimeType } = req.body;
      if (!fileData || !mimeType) {
        return res.status(400).json({ error: "Missing fileData or mimeType" });
      }

      const apiKey = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(400).json({ error: "GEMINI_API_KEY is not configured" });
      }

      const { GoogleGenAI } = await import("@google/genai");
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });

      const prompt = `你是一个制造业数据提取专家。请提取图片表格中的物料名称、长度和单位。严格且仅输出一个合法的 JSON 数组，格式如：[{"name": "604#SP线", "length": 1890.07, "unit": "M"}]。请不要输出任何 Markdown 标记、代码块标记或其他多余的解释性文字。`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: {
          parts: [
            { text: prompt },
            { inlineData: { mimeType, data: fileData } }
          ]
        },
        config: {
          responseMimeType: "application/json"
        }
      });

      let jsonStr = response.text || "";
      // Clean markdown just in case the model ignored responseMimeType
      jsonStr = jsonStr.replace(/```json/g, '').replace(/```/g, '').trim();

      try {
        const parsed = JSON.parse(jsonStr);
        res.json({ result: parsed });
      } catch (err) {
        res.status(500).json({ error: "解析 AI 返回的 JSON 数据失败，图片内容可能无法识别。" });
      }
    } catch (error: any) {
      console.error("Gemini Error:", error);
      res.status(500).json({ error: error.message || "Internal Server Error" });
    }
  });

  // Cloudflare Function proxy endpoint for local parity
  app.post("/api/ocr", async (req, res) => {
    try {
      const { base64Data, mimeType } = req.body;
      if (!base64Data || !mimeType) {
        return res.status(400).json({ error: "Missing base64Data or mimeType" });
      }

      const apiKey = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(500).json({ error: "服务器未配置 GEMINI_API_KEY 环境变量" });
      }

      const { GoogleGenAI } = await import("@google/genai");
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });

      const prompt = "你是一个制造业数据提取专家。请提取图片表格中的物料名称、长度和单位。严格且仅输出一个合法的 JSON 数组，格式如：[{\"name\": \"604#SP线\", \"length\": 1890.07, \"unit\": \"M\"}]。请不要输出任何 Markdown 标记、代码块标记或其他多余的解释性文字。";

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: {
          parts: [
            { text: prompt },
            { inlineData: { mimeType, data: base64Data } }
          ]
        },
        config: {
          responseMimeType: "application/json"
        }
      });

      let jsonStr = response.text || "";
      jsonStr = jsonStr.replace(/```json/g, '').replace(/```/g, '').trim();

      try {
        const parsed = JSON.parse(jsonStr);
        res.json(parsed);
      } catch (err) {
        res.status(500).json({ error: "解析 AI 返回的 JSON 数据失败，图片内容可能无法识别。" });
      }
    } catch (error: any) {
      console.error("Gemini Error:", error);
      res.status(500).json({ error: error.message || "Internal Server Error" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
