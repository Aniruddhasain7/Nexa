import axios from "axios";
import Chat from "../models/Chat.js";
import imagekit from "../configs/imagekit.js";
import openai from "../configs/openai.js";
import { extractText, getDocumentProxy } from "unpdf";

const getMedType = (mime) => {
  if (mime.startsWith("image/")) return "image";
  if (mime === "application/pdf") return "pdf";
  return "file";
};

const GEMINI_MODELS = [
  "gemini-3.1-flash-lite",
  "gemini-2.5-flash-lite",
  "gemini-2.5-pro",
];

const createGeminiCompletion = async (messages, models = GEMINI_MODELS) => {
  let lastError = null;

  for (const model of models) {
    try {
      const response = await openai.chat.completions.create({
        model,
        messages,
      });
      return response;
    } catch (error) {
      console.warn(
        `[Gemini Fallback] Model "${model}" failed: ${error.message}. Trying next Gemini model...`,
      );
      lastError = error;
    }
  }

  throw new Error(
    `All Gemini fallback models failed. Last error: ${lastError?.message}`,
  );
};

export const textMessageController = async (req, res) => {
  let clientDisconnected = false;
  res.on("close", () => {
    if (!res.writableEnded) {
      clientDisconnected = true;
    }
  });

  try {
    const userId = req.user._id;
    const { chatId, prompt } = req.body;

    if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
      return res.json({ success: false, message: "Prompt cannot be empty" });
    }

    const chat = await Chat.findOne({ userId, _id: chatId });
    if (!chat) {
      return res.json({ success: false, message: "Chat not found" });
    }

    const { choices } = await createGeminiCompletion([
      {
        role: "user",
        content: prompt,
      },
    ]);

    if (clientDisconnected) return;

    chat.messages.push({
      role: "user",
      content: prompt,
      timestamp: Date.now(),
      isImage: false,
    });
    if (chat.name === "New Chat") {
      chat.name = prompt.slice(0, 30);
    }

    const reply = {
      role: "assistant",
      content: choices[0].message.content,
      timestamp: Date.now(),
      isImage: false,
    };

    chat.messages.push(reply);
    await chat.save();

    return res.json({ success: true, reply });
  } catch (error) {
    if (res.headersSent || clientDisconnected) return;
    return res.json({ success: false, message: error.message });
  }
};

export const imageMessageController = async (req, res) => {
  let clientDisconnected = false;
  res.on("close", () => {
    if (!res.writableEnded) {
      clientDisconnected = true;
    }
  });

  try {
    const userId = req.user._id;
    const { prompt, chatId } = req.body;

    if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
      return res.json({ success: false, message: "Prompt cannot be empty" });
    }

    const chat = await Chat.findOne({ userId, _id: chatId });
    if (!chat) {
      return res.json({ success: false, message: "Chat not found" });
    }

    const encodedPrompt = encodeURIComponent(prompt);
    const endpoint = (process.env.IMAGEKIT_URL_ENDPOINT || "").replace(/\/$/, "");
    if (!endpoint) {
      return res.json({
        success: false,
        message: "ImageKit URL endpoint is not configured.",
      });
    }

    const generatedImageUrl = `${endpoint}/ik-genimg-prompt-${encodedPrompt}/nexa/${Date.now()}.png?tr=w-800,h-800`;

    const aiImageResponse = await axios.get(generatedImageUrl, {
      responseType: "arraybuffer",
      timeout: 30000,
    });

    if (clientDisconnected) return;

    const base64Image = `data:image/png;base64,${Buffer.from(
      aiImageResponse.data,
      "binary",
    ).toString("base64")}`;

    const uploadResponse = await imagekit.upload({
      file: base64Image,
      fileName: `${Date.now()}.png`,
      folder: "nexa",
    });

    if (clientDisconnected) return;

    chat.messages.push({
      role: "user",
      content: prompt,
      timestamp: Date.now(),
      isImage: false,
    });
    if (chat.name === "New Chat") {
      chat.name = prompt.slice(0, 30);
    }

    const reply = {
      role: "assistant",
      content: uploadResponse.url,
      timestamp: Date.now(),
      isImage: true,
    };

    chat.messages.push(reply);
    await chat.save();

    return res.json({ success: true, reply });
  } catch (error) {
    if (res.headersSent || clientDisconnected) return;
    return res.json({ success: false, message: error.message });
  }
};

export const uploadMediaController = async (req, res) => {
  let clientDisconnected = false;
  res.on("close", () => {
    if (!res.writableEnded) {
      clientDisconnected = true;
    }
  });

  try {
    const userId = req.user._id;
    const { chatId, prompt } = req.body;
    const file = req.file;

    if (!file) return res.json({ success: false, message: "No file uploaded" });

    const chat = await Chat.findOne({ userId, _id: chatId });
    if (!chat) return res.json({ success: false, message: "Chat not found" });

    const medType = getMedType(file.mimetype);
    const base64File = `data:${file.mimetype};base64,${file.buffer.toString("base64")}`;

    const uploadResponse = await imagekit.upload({
      file: base64File,
      fileName: `${Date.now()}_${file.originalname}`,
      folder: "nexa/uploads",
    });

    if (clientDisconnected) return;

    const mediaUrl = uploadResponse.url;
    const userContent =
      prompt?.trim() ||
      (medType === "image"
        ? "Analyze this image"
        : medType === "pdf"
          ? "Analyze this PDF document"
          : "Describe this file");

    const userMessage = {
      role: "user",
      content: userContent,
      timestamp: Date.now(),
      isImage: false,
      mediaUrl,
      mediaType: medType,
    };

    let aiMessages;
    if (medType === "image") {
      aiMessages = [
        {
          role: "user",
          content: [
            { type: "text", text: userContent },
            { type: "image_url", image_url: { url: mediaUrl } },
          ],
        },
      ];
    } else if (medType === "pdf") {
      let pdfText = "";
      let numPages = 1;
      try {
        const pdf = await getDocumentProxy(new Uint8Array(file.buffer));
        const result = await extractText(pdf, { mergePages: true });
        pdfText = (result.text || "").trim();
        numPages = result.totalPages || 1;
      } catch (err) {
        console.error("PDF parse error:", err.message);
      }

      const pdfContext = pdfText
        ? `[Attached PDF Document: "${file.originalname}" (${numPages} page${numPages > 1 ? "s" : ""})]\n\nExtracted Text Content:\n${pdfText.slice(0, 15000)}`
        : `[Attached PDF Document: "${file.originalname}" (${numPages} page${numPages > 1 ? "s" : ""})]\n\nNote: No text could be automatically extracted from this PDF document (it may contain scanned image pages).`;

      aiMessages = [
        {
          role: "user",
          content: `${userContent}\n\n${pdfContext}`,
        },
      ];
    } else {
      const textContent = file.buffer.toString("utf-8");
      aiMessages = [
        {
          role: "user",
          content: `${userContent}\n\nFile contents:\n${textContent.slice(0, 10000)}`,
        },
      ];
    }

    const { choices } = await createGeminiCompletion(aiMessages);

    if (clientDisconnected) return;

    chat.messages.push(userMessage);
    if (chat.name === "New Chat") chat.name = userContent.slice(0, 30);

    const reply = {
      role: "assistant",
      content: choices[0].message.content,
      timestamp: Date.now(),
      isImage: false,
    };

    chat.messages.push(reply);
    await chat.save();

    return res.json({ success: true, reply, mediaUrl, mediaType: medType });
  } catch (error) {
    if (res.headersSent || clientDisconnected) return;
    return res.json({ success: false, message: error.message });
  }
};
