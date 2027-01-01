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

const SYSTEM_PROMPT =
  "You are Nexa, a helpful AI assistant. Maintain full context across the entire conversation—resolve references like 'it', 'that', 'this', or follow-up instructions like 'answer in brief', 'explain more', or 'try again' using prior messages. Do not give overly short or terse answers; provide clear, complete, well-structured explanations with helpful detail and examples where appropriate so the user gets a proper answer. Only keep a response brief if the user explicitly asks for a short or brief answer. Avoid irrelevant filler or off-topic content.";

const MAX_HISTORY_MESSAGES = 20;
const MAX_HISTORY_CHARS = 30000;
const MAX_HISTORY_IMAGES = 2;

const buildConversationHistory = (messages = []) => {
  const validMessages = messages.filter(
    (msg) =>
      (msg.role === "user" || msg.role === "assistant") &&
      typeof msg.content === "string" &&
      msg.content.trim().length > 0,
  );

  const selected = [];
  let totalChars = 0;
  let imageCount = 0;

  for (let i = validMessages.length - 1; i >= 0; i--) {
    if (selected.length >= MAX_HISTORY_MESSAGES) break;

    const msg = validMessages[i];
    let formatted;
    let charCost = 0;

    if (msg.isImage) {
      const content = `[Generated image: ${msg.content}]`;
      formatted = { role: msg.role, content };
      charCost = content.length;
    } else if (msg.role === "user" && msg.mediaUrl && msg.mediaType === "image") {
      if (imageCount < MAX_HISTORY_IMAGES) {
        formatted = {
          role: "user",
          content: [
            { type: "text", text: msg.content },
            { type: "image_url", image_url: { url: msg.mediaUrl } },
          ],
        };
        imageCount += 1;
        charCost = msg.content.length + 1000;
      } else {
        const content = `${msg.content}\n[Previously attached image]`;
        formatted = { role: "user", content };
        charCost = content.length;
      }
    } else if (msg.role === "user" && msg.mediaUrl && msg.mediaType) {
      const content = msg.extractedText
        ? `${msg.content}\n\n${msg.extractedText}`
        : `${msg.content}\n[Previously attached ${msg.mediaType}]`;
      formatted = { role: "user", content };
      charCost = content.length;
    } else {
      formatted = { role: msg.role, content: msg.content };
      charCost = msg.content.length;
    }

    if (selected.length > 0 && totalChars + charCost > MAX_HISTORY_CHARS) {
      break;
    }

    selected.push(formatted);
    totalChars += charCost;
  }

  selected.reverse();

  while (selected.length > 0 && selected[0].role === "assistant") {
    selected.shift();
  }

  return selected;
};

const createGeminiCompletion = async (messages, models = GEMINI_MODELS) => {
  let lastError = null;
  const fullMessages = [{ role: "system", content: SYSTEM_PROMPT }, ...messages];

  for (const model of models) {
    try {
      const response = await openai.chat.completions.create({
        model,
        messages: fullMessages,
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

    if (!chatId) {
      return res.json({ success: false, message: "Chat ID is required" });
    }

    const chat = await Chat.findOne({ userId, _id: chatId });
    if (!chat) {
      return res.json({ success: false, message: "Chat not found" });
    }

    const history = buildConversationHistory(chat.messages);

    const { choices } = await createGeminiCompletion([
      ...history,
      {
        role: "user",
        content: prompt,
      },
    ]);

    if (clientDisconnected) return;

    const replyContent = choices?.[0]?.message?.content?.trim();
    if (!replyContent) {
      throw new Error("AI returned an empty response. Please try again.");
    }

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
      content: replyContent,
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

    if (!chatId) {
      return res.json({ success: false, message: "Chat ID is required" });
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
    if (!chatId) return res.json({ success: false, message: "Chat ID is required" });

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
    let storedExtractedText = null;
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

      storedExtractedText = pdfContext;
      aiMessages = [
        {
          role: "user",
          content: `${userContent}\n\n${pdfContext}`,
        },
      ];
    } else {
      const textContent = file.buffer.toString("utf-8");
      const fileContext = `[Attached File: "${file.originalname}"]\n\nFile contents:\n${textContent.slice(0, 10000)}`;
      storedExtractedText = fileContext;
      aiMessages = [
        {
          role: "user",
          content: `${userContent}\n\n${fileContext}`,
        },
      ];
    }

    const history = buildConversationHistory(chat.messages);
    const { choices } = await createGeminiCompletion([...history, ...aiMessages]);

    if (clientDisconnected) return;

    const replyContent = choices?.[0]?.message?.content?.trim();
    if (!replyContent) {
      throw new Error("AI returned an empty response. Please try again.");
    }

    userMessage.extractedText = storedExtractedText;
    chat.messages.push(userMessage);
    if (chat.name === "New Chat") chat.name = userContent.slice(0, 30);

    const reply = {
      role: "assistant",
      content: replyContent,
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

export const editMessageController = async (req, res) => {
  let clientDisconnected = false;
  res.on("close", () => {
    if (!res.writableEnded) {
      clientDisconnected = true;
    }
  });

  try {
    const userId = req.user._id;
    const { chatId, messageIndex, prompt } = req.body;
    const trimmedPrompt = typeof prompt === "string" ? prompt.trim() : "";

    if (!chatId) {
      return res.json({ success: false, message: "Chat ID is required" });
    }
    if (!trimmedPrompt) {
      return res.json({ success: false, message: "Prompt cannot be empty" });
    }

    const chat = await Chat.findOne({ userId, _id: chatId });
    if (!chat) {
      return res.json({ success: false, message: "Chat not found" });
    }

    const idx = Number(messageIndex);
    if (!Number.isInteger(idx) || idx < 0 || idx >= chat.messages.length) {
      return res.json({ success: false, message: "Invalid message index" });
    }

    const targetMessage = chat.messages[idx];
    if (targetMessage.role !== "user") {
      return res.json({ success: false, message: "Only user messages can be edited" });
    }

    const priorMessages = chat.messages.slice(0, idx);
    const history = buildConversationHistory(priorMessages);

    let aiUserTurn;
    if (targetMessage.mediaUrl && targetMessage.mediaType === "image") {
      aiUserTurn = {
        role: "user",
        content: [
          { type: "text", text: trimmedPrompt },
          { type: "image_url", image_url: { url: targetMessage.mediaUrl } },
        ],
      };
    } else if (targetMessage.extractedText) {
      aiUserTurn = {
        role: "user",
        content: `${trimmedPrompt}\n\n${targetMessage.extractedText}`,
      };
    } else {
      aiUserTurn = {
        role: "user",
        content: trimmedPrompt,
      };
    }

    const { choices } = await createGeminiCompletion([...history, aiUserTurn]);

    if (clientDisconnected) return;

    const replyContent = choices?.[0]?.message?.content?.trim();
    if (!replyContent) {
      throw new Error("AI returned an empty response. Please try again.");
    }

    const updatedUserMessage = {
      role: "user",
      content: trimmedPrompt,
      timestamp: Date.now(),
      isImage: false,
      ...(targetMessage.mediaUrl ? { mediaUrl: targetMessage.mediaUrl } : {}),
      ...(targetMessage.mediaType ? { mediaType: targetMessage.mediaType } : {}),
      ...(targetMessage.extractedText ? { extractedText: targetMessage.extractedText } : {}),
    };

    const reply = {
      role: "assistant",
      content: replyContent,
      timestamp: Date.now(),
      isImage: false,
    };

    chat.messages = [...priorMessages, updatedUserMessage, reply];
    await chat.save();

    return res.json({ success: true, reply });
  } catch (error) {
    if (res.headersSent || clientDisconnected) return;
    return res.json({ success: false, message: error.message });
  }
};
