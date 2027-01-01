import { useEffect, useRef, useState } from "react";
import { useAppContext } from "../context/AppContext";
import Message from "./Message";
import Camera from "./Camera";
import toast from "react-hot-toast";
import {
  FaMicrophone,
  FaPlus,
  FaCamera,
  FaTimes,
  FaChevronDown,
  FaFilePdf,
  FaSquare,
} from "react-icons/fa";
import { LuPaperclip } from "react-icons/lu";
import { IoSend } from "react-icons/io5";
import logo from "../assets/logo.png";

const CHATBOX_PLACEHOLDERS = [
  "Ask me anything",
  "What is on your mind?",
  "How can Nexa assist you today?",
  "Let's create something amazing!",
  "What can I help you learn or build?",
];

const Chatbot = () => {
  const containerRef = useRef(null);
  const abortControllerRef = useRef(null);
  const fileInputRef = useRef(null);
  const textareaRef = useRef(null);
  const recognitionRef = useRef(null);
  const previewHandedOffRef = useRef(false);
  const prevChatIdRef = useRef(null);

  const { selectedChat, theme, user, axios, token, fetchUserChats, autoScroll, sendWithEnter } =
    useAppContext();

  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [mode, setMode] = useState("text");
  const [isRecording, setIsRecording] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [isCameraOpen, setIsCameraOpen] = useState(false);

  const [mediaFile, setMediaFile] = useState(null);
  const [mediaPreview, setMediaPreview] = useState(null);
  const [mediaType, setMediaType] = useState(null);
  const [isTyping, setIsTyping] = useState(false);
  const [stopTyping, setStopTyping] = useState(false);
  const [chatBoxPlaceholder, setChatBoxPlaceholder] =
    useState("Ask me anything");

  const getMediaCategory = (file) => {
    if (file.type.startsWith("image/")) return "image";
    if (
      file.type === "application/pdf" ||
      file.name.toLowerCase().endsWith(".pdf")
    )
      return "pdf";
    return "file";
  };

  const clearMedia = (revoke = true) => {
    if (revoke && mediaPreview && !previewHandedOffRef.current) {
      URL.revokeObjectURL(mediaPreview);
    }
    previewHandedOffRef.current = false;
    setMediaFile(null);
    setMediaPreview(null);
    setMediaType(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleCameraCapture = (file, previewUrl) => {
    setMediaFile(file);
    setMediaType("image");
    setMediaPreview(previewUrl);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) {
      return toast.error("File too large. Max size is 20 MB.");
    }
    const cat = getMediaCategory(file);
    setMediaFile(file);
    setMediaType(cat);
    if (cat === "image") {
      setMediaPreview(URL.createObjectURL(file));
    } else {
      setMediaPreview(null);
    }
  };

  const formatPrompt = (text) => {
    const trimmed = text.trim();
    return trimmed ? trimmed.charAt(0).toUpperCase() + trimmed.slice(1) : "";
  };

  const sendWithMedia = async () => {
    if (!user) return toast("Login to send a message");
    if (!selectedChat?._id) return toast.error("Please create or select a chat first");
    const promptCopy = prompt;
    const previewUrl = mediaPreview;
    try {
      setLoading(true);
      const formattedPrompt = formatPrompt(prompt);
      setPrompt("");

      const previewType = mediaType;
      const fileName = mediaFile.name;
      setMessages((prev) => [
        ...prev,
        {
          role: "user",
          content:
            formattedPrompt ||
            (previewType === "image"
              ? "Analyze this image"
              : previewType === "pdf"
                ? "Analyze this PDF document"
                : `File: ${fileName}`),
          timestamp: Date.now(),
          isImage: false,
          mediaUrl: previewUrl,
          mediaType: previewType,
          _isLocal: true,
        },
      ]);

      const form = new FormData();
      form.append("file", mediaFile);
      form.append("chatId", selectedChat._id);
      if (formattedPrompt) form.append("prompt", formattedPrompt);

      previewHandedOffRef.current = Boolean(previewUrl);
      clearMedia(false);

      abortControllerRef.current = new AbortController();
      const { data } = await axios.post("/api/message/upload-media", form, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "multipart/form-data",
        },
        signal: abortControllerRef.current.signal,
      });

      if (data.success) {
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        setMessages((prev) => {
          const copy = [...prev];
          for (let i = copy.length - 1; i >= 0; i--) {
            if (copy[i].role === "user" && copy[i]._isLocal) {
              copy[i] = { ...copy[i], mediaUrl: data.mediaUrl, _isLocal: false };
              break;
            }
          }
          return [
            ...copy,
            data.reply.isImage ? data.reply : { ...data.reply, _animate: true },
          ];
        });
        if (!data.reply.isImage) {
          setIsTyping(true);
          setStopTyping(false);
        }
        fetchUserChats();
      } else {
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        toast.error(data.message);
        setPrompt(promptCopy);
        setMessages((prev) => prev.slice(0, -1));
      }
    } catch (error) {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setMessages((prev) => prev.slice(0, -1));
      if (error.name === "CanceledError" || error.name === "AbortError") {
        return;
      }
      setPrompt(promptCopy);
      toast.error(error.response?.data?.message || error.message);
    } finally {
      setLoading(false);
      abortControllerRef.current = null;
    }
  };

  const sendMessage = async (inputPrompt) => {
    const textToSend = formatPrompt(inputPrompt || prompt);
    if (!textToSend) return;
    if (!user) return toast("Login to send message");
    if (!selectedChat?._id) return toast.error("Please create or select a chat first");

    try {
      setLoading(true);
      const promptCopy = textToSend;
      setPrompt("");

      setMessages((prev) => [
        ...prev,
        {
          role: "user",
          content: textToSend,
          timestamp: Date.now(),
          isImage: false,
        },
      ]);

      abortControllerRef.current = new AbortController();
      const { data } = await axios.post(
        `/api/message/${mode}`,
        {
          chatId: selectedChat._id,
          prompt: textToSend,
        },
        {
          headers: { Authorization: `Bearer ${token}` },
          signal: abortControllerRef.current.signal,
        },
      );

      if (data.success) {
        const shouldAnimateReply = !data.reply.isImage;
        setMessages((prev) => [
          ...prev,
          shouldAnimateReply ? { ...data.reply, _animate: true } : data.reply,
        ]);
        if (shouldAnimateReply) {
          setIsTyping(true);
          setStopTyping(false);
        }
        fetchUserChats();
      } else {
        toast.error(data.message);
        setPrompt(promptCopy);
        setMessages((prev) => prev.slice(0, -1));
      }
    } catch (error) {
      setMessages((prev) => prev.slice(0, -1));
      if (error.name === "CanceledError" || error.name === "AbortError") {
        return;
      }
      setPrompt(textToSend);
      toast.error(error.response?.data?.message || error.message);
    } finally {
      setLoading(false);
      abortControllerRef.current = null;
    }
  };

  const handleEditMessage = async (index, newPrompt) => {
    const textToSend = formatPrompt(newPrompt);
    if (!textToSend || loading || isTyping) return;
    if (!user) return toast("Login to edit message");
    if (!selectedChat?._id) return toast.error("Please create or select a chat first");

    const prevMessages = messages;
    const targetMsg = messages[index];
    if (!targetMsg || targetMsg.role !== "user") return;

    try {
      setLoading(true);
      setMessages([
        ...messages.slice(0, index),
        {
          ...targetMsg,
          content: textToSend,
          timestamp: Date.now(),
        },
      ]);

      abortControllerRef.current = new AbortController();
      const { data } = await axios.post(
        "/api/message/edit",
        {
          chatId: selectedChat._id,
          messageIndex: index,
          prompt: textToSend,
        },
        {
          headers: { Authorization: `Bearer ${token}` },
          signal: abortControllerRef.current.signal,
        },
      );

      if (data.success) {
        const shouldAnimateReply = !data.reply.isImage;
        setMessages((prev) => [
          ...prev,
          shouldAnimateReply ? { ...data.reply, _animate: true } : data.reply,
        ]);
        if (shouldAnimateReply) {
          setIsTyping(true);
          setStopTyping(false);
        }
        fetchUserChats();
      } else {
        toast.error(data.message || "Failed to resend edited message");
        setMessages(prevMessages);
      }
    } catch (error) {
      setMessages(prevMessages);
      if (error.name === "CanceledError" || error.name === "AbortError") {
        return;
      }
      toast.error(error.response?.data?.message || error.message);
    } finally {
      setLoading(false);
      abortControllerRef.current = null;
    }
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (loading || isTyping) return;
    if (mediaFile) {
      await sendWithMedia();
    } else {
      await sendMessage();
    }
  };

  const toggleRecording = () => {
    if (isRecording && recognitionRef.current) {
      recognitionRef.current.stop();
      return;
    }

    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition)
      return toast.error(
        "Speech recognition is not supported in this browser.",
      );

    const recognition = new SpeechRecognition();
    recognitionRef.current = recognition;
    recognition.onstart = () => setIsRecording(true);
    recognition.onresult = (event) => {
      const transcript = formatPrompt(
        Array.from(event.results)
          .map((r) => r[0].transcript)
          .join("")
      );
      setPrompt(transcript);
      if (event.results[event.results.length - 1]?.isFinal) {
        recognition.stop();
        sendMessage(transcript);
      }
    };
    recognition.onerror = (event) => {
      toast.error("Speech recognition error: " + event.error);
      setIsRecording(false);
      recognitionRef.current = null;
    };
    recognition.onend = () => {
      setIsRecording(false);
      recognitionRef.current = null;
    };
    recognition.start();
  };

  const onStop = () => {
    if (abortControllerRef.current) abortControllerRef.current.abort();
    if (isTyping) setStopTyping(true);
  };

  const handleTypingTick = () => {
    if (containerRef.current && autoScroll) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  };

  const handleTypingComplete = (index, partialContent) => {
    setMessages((prev) =>
      prev.map((msg, i) =>
        i === index
          ? {
              ...msg,
              _animate: false,
              content: typeof partialContent === "string" ? partialContent : msg.content,
            }
          : msg
      )
    );
    setIsTyping(false);
    setStopTyping(false);
  };

  useEffect(() => {
    const nextChatId = selectedChat?._id || null;
    if (prevChatIdRef.current === nextChatId) return;
    prevChatIdRef.current = nextChatId;

    setIsTyping(false);
    setStopTyping(false);
    if (selectedChat) {
      setMessages(selectedChat.messages || []);
      const randomChatBox =
        CHATBOX_PLACEHOLDERS[
          Math.floor(Math.random() * CHATBOX_PLACEHOLDERS.length)
        ];
      setChatBoxPlaceholder(randomChatBox);
    } else {
      setMessages([]);
    }
  }, [selectedChat]);
  useEffect(() => {
    if (containerRef.current && autoScroll) {
      containerRef.current.scrollTo({
        top: containerRef.current.scrollHeight,
        behavior: "smooth",
      });
    }
  }, [messages, autoScroll]);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 160)}px`;
    }
  }, [prompt]);

  useEffect(
    () => () => {
      if (mediaPreview && !previewHandedOffRef.current) {
        URL.revokeObjectURL(mediaPreview);
      }
    },
    [mediaPreview],
  );

  useEffect(
    () => () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    },
    [],
  );

  return (
    <div className="flex-1 min-w-0 min-h-0 flex flex-col justify-between px-7 sm:px-8 pt-[max(3.5rem,calc(env(safe-area-inset-top)+3rem))] pb-[max(0.75rem,env(safe-area-inset-bottom))] md:p-10 md:pt-10 xl:mx-20 2xl:pr-10">
      <div ref={containerRef} className="flex-1 min-h-0 mb-3 md:mb-5 overflow-y-auto overscroll-y-contain overflow-x-hidden">
        {messages.length === 0 && (
          <div className="h-full flex flex-col items-center justify-center gap-2 px-2">
            <img
              src={logo}
              alt="Nexa Logo"
              className="w-14 h-14 sm:w-18 sm:h-18 lg:w-20 lg:h-20 object-contain mb-1 sm:mb-2 select-none"
            />
            <h1 className="text-2xl sm:text-5xl lg:text-6xl font-semibold text-center text-gray-900 dark:text-white leading-tight">
              Hi {user?.name?.split(" ")[0] || "there"}
            </h1>
            <p className="mt-1.5 sm:mt-3 text-base sm:text-3xl lg:text-4xl text-center text-gray-500 dark:text-gray-300 leading-snug">
              {chatBoxPlaceholder}
            </p>
          </div>
        )}
        {(messages.length > 0 || loading) && (
          <div className="w-full max-w-[765px] mx-auto">
            {messages.map((message, index) => (
              <Message
                key={`${selectedChat?._id || "chat"}-${index}`}
                message={message}
                stopTyping={stopTyping}
                onTypingTick={handleTypingTick}
                onTypingComplete={(partial) => handleTypingComplete(index, partial)}
                onEditMessage={(newPrompt) => handleEditMessage(index, newPrompt)}
                disableEdit={loading || isTyping}
              />
            ))}
            {loading && (
              <div className="loader flex items-center gap-1.5">
                <div className="w-1.5 h-1.5 rounded-full bg-gray-500 dark:bg-white animate-bounce"></div>
                <div className="w-1.5 h-1.5 rounded-full bg-gray-500 dark:bg-white animate-bounce"></div>
                <div className="w-1.5 h-1.5 rounded-full bg-gray-500 dark:bg-white animate-bounce"></div>
              </div>
            )}
          </div>
        )}
      </div>

      {mediaFile && (
        <div
          className="relative flex items-center gap-3 mb-2.5 md:mb-3 mx-auto w-full max-w-2xl
          bg-primary/20 dark:bg-[#18181b]/90 dark:backdrop-blur-md border border-primary/30 dark:border-white/10
          shadow-md dark:shadow-black/40 rounded-2xl px-3 py-2.5 sm:px-4 sm:py-3"
        >
          {mediaType === "image" && mediaPreview && (
            <img
              src={mediaPreview}
              alt="preview"
              className="h-16 w-16 sm:h-20 sm:w-20 object-cover rounded-xl border border-primary/20 shadow shrink-0"
            />
          )}
          {mediaType === "pdf" && (
            <div
              className="h-16 w-16 sm:h-20 sm:w-20 flex flex-col items-center justify-center rounded-xl shrink-0
              bg-red-500/15 dark:bg-red-950/40 border border-red-500/30 text-red-500 shadow"
            >
              <FaFilePdf size={24} />
              <span className="text-[10px] font-semibold mt-1 text-red-500 tracking-wider">
                PDF
              </span>
            </div>
          )}
          {mediaType === "file" && (
            <div
              className="h-16 w-16 sm:h-20 sm:w-20 flex flex-col items-center justify-center rounded-xl shrink-0
              bg-primary/20 dark:bg-[#27272a]/70 border border-primary/30 dark:border-white/10"
            >
              <span className="text-xl sm:text-2xl">📄</span>
              <span className="text-[10px] mt-1 text-gray-500 dark:text-zinc-400 truncate w-14 sm:w-16 text-center">
                {mediaFile.name.includes(".")
                  ? mediaFile.name.split(".").pop().toUpperCase()
                  : "FILE"}
              </span>
            </div>
          )}

          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium dark:text-zinc-200 truncate">
              {mediaFile.name}
            </p>
            <p className="text-xs text-gray-400 dark:text-zinc-400 mt-0.5">
              {(mediaFile.size / 1024).toFixed(1)} KB &bull;{" "}
              {mediaType.toUpperCase()}
            </p>
          </div>

          <button
            type="button"
            onClick={() => clearMedia()}
            className="absolute top-2 right-2 p-1 rounded-full bg-gray-200 dark:bg-zinc-800
            hover:bg-red-100 dark:hover:bg-red-900/40 transition-colors text-gray-500 dark:text-zinc-400 hover:text-red-500"
          >
            <FaTimes size={11} />
          </button>
        </div>
      )}

      <form
        onSubmit={onSubmit}
        className="bg-primary/20 dark:bg-[#18181b]/90 dark:backdrop-blur-md border border-primary/30
        dark:border-white/10 shadow-xs dark:shadow-2xl dark:shadow-black/50 rounded-[28px] w-full max-w-[765px] p-1.5 sm:p-2.5 pl-2.5 sm:pl-4.5 pr-2 sm:pr-3 mx-auto flex gap-1.5 sm:gap-3 items-end transition-all"
      >
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          accept="image/jpeg,image/png,.jpg,.jpeg,.png,.txt,.pdf,application/pdf"
          onChange={handleFileSelect}
        />

        <div className="relative mb-0.5">
          <button
            type="button"
            onClick={() => setAttachMenuOpen(!attachMenuOpen)}
            className={`p-2 rounded-full cursor-pointer touch-manipulation transition-all duration-300 ${
              mediaFile
                ? "text-white bg-linear-to-r from-[#00E5FF] to-[#0096FF]"
                : attachMenuOpen
                  ? "text-white bg-primary/30 dark:bg-white/15"
                  : "text-gray-500 dark:text-zinc-400 hover:text-primary dark:hover:text-white"
            }`}
            title="Attach file or take photo"
          >
            <FaPlus
              size={15}
              className={`transition-transform duration-300 ${
                attachMenuOpen ? "rotate-45" : ""
              }`}
            />
          </button>

          {attachMenuOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setAttachMenuOpen(false)}
              ></div>
              <div
                className={`absolute bottom-full left-0 mb-3 w-56 rounded-2xl overflow-hidden shadow-2xl z-50 animate-in fade-in slide-in-from-bottom-2 border p-1.5 flex flex-col gap-1 ${
                  theme === "dark"
                    ? "bg-[#18181b]/95 backdrop-blur-xl border-white/10 shadow-black/80"
                    : "bg-white/95 backdrop-blur-xl border-primary/20 shadow-xl"
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setAttachMenuOpen(false);
                    fileInputRef.current?.click();
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all group cursor-pointer ${
                    theme === "dark"
                      ? "hover:bg-white/10 text-zinc-200 hover:text-white"
                      : "hover:bg-primary/10 text-gray-700 hover:text-primary"
                  }`}
                >
                  <div
                    className={`p-2 rounded-xl transition-colors ${
                      theme === "dark"
                        ? "bg-white/5 group-hover:bg-[#00E5FF]/20 text-[#00E5FF]"
                        : "bg-primary/10 group-hover:bg-primary/20 text-primary"
                    }`}
                  >
                    <LuPaperclip size={16} />
                  </div>
                  <div className="flex flex-col">
                    <span className="text-xs font-semibold">Upload File</span>
                    <span
                      className={`text-[10px] ${
                        theme === "dark" ? "text-zinc-400" : "text-gray-500"
                      }`}
                    >
                      Images, PDFs, documents
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setAttachMenuOpen(false);
                    setIsCameraOpen(true);
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all group cursor-pointer ${
                    theme === "dark"
                      ? "hover:bg-white/10 text-zinc-200 hover:text-white"
                      : "hover:bg-primary/10 text-gray-700 hover:text-primary"
                  }`}
                >
                  <div
                    className={`p-2 rounded-xl transition-colors ${
                      theme === "dark"
                        ? "bg-white/5 group-hover:bg-[#0096FF]/20 text-[#0096FF]"
                        : "bg-primary/10 group-hover:bg-primary/20 text-primary"
                    }`}
                  >
                    <FaCamera size={15} />
                  </div>
                  <div className="flex flex-col">
                    <span className="text-xs font-semibold">Take Photo</span>
                    <span
                      className={`text-[10px] ${
                        theme === "dark" ? "text-zinc-400" : "text-gray-500"
                      }`}
                    >
                      Use live camera
                    </span>
                  </div>
                </button>
              </div>
            </>
          )}
        </div>

        <textarea
          ref={textareaRef}
          rows={1}
          value={prompt}
          onChange={(e) => {
            const val = e.target.value;
            setPrompt(val ? val.charAt(0).toUpperCase() + val.slice(1) : "");
          }}
          onKeyDown={(e) => {
            const shouldSubmit = sendWithEnter
              ? !e.shiftKey
              : e.ctrlKey || e.metaKey;
            if (e.key === "Enter" && shouldSubmit) {
              e.preventDefault();
              if (prompt.trim() || mediaFile) {
                onSubmit(e);
              }
            }
          }}
          placeholder={mediaFile ? "Add a message" : "Ask Nexa anything"}
          className="flex-1 min-w-0 w-full text-base sm:text-sm outline-none bg-transparent text-gray-800 dark:text-zinc-100 placeholder:text-gray-400 dark:placeholder:text-zinc-500 resize-none max-h-36 sm:max-h-40 py-1.5 leading-relaxed overflow-y-auto"
          required={!mediaFile}
        />

        {!mediaFile && (
          <div className="relative mb-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setDropdownOpen(!dropdownOpen)}
              className={`text-sm pl-2 pr-1.5 py-1.5 outline-none bg-transparent cursor-pointer touch-manipulation transition-colors flex items-center gap-1.5 ${
                theme === "dark"
                  ? "text-zinc-400 hover:text-white"
                  : "text-gray-500 hover:text-gray-900"
              }`}
            >
              {mode === "text" ? "Text" : "Image"}
              <FaChevronDown
                size={8}
                className={`transition-transform duration-300 ${dropdownOpen ? "rotate-180" : ""}`}
              />
            </button>

            {dropdownOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setDropdownOpen(false)}
                ></div>
                <div
                  className={`absolute bottom-full right-0 mb-3 w-32 rounded-xl overflow-hidden shadow-2xl z-50 animate-in fade-in slide-in-from-bottom-2 ${
                    theme === "dark"
                      ? "bg-[#18181b]/95 backdrop-blur-md"
                      : "bg-white"
                  }`}
                >
                  <div className="p-1 flex flex-col gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setMode("text");
                        setDropdownOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2.5 sm:py-2 rounded-lg text-xs transition-all cursor-pointer touch-manipulation ${
                        mode === "text"
                          ? theme === "dark"
                            ? "bg-white/10 text-white font-medium"
                            : "bg-primary/10 text-primary font-medium"
                          : theme === "dark"
                            ? "text-zinc-400 hover:bg-white/5 hover:text-zinc-200"
                            : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                      }`}
                    >
                      Text
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMode("image");
                        setDropdownOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2.5 sm:py-2 rounded-lg text-xs transition-all cursor-pointer touch-manipulation ${
                        mode === "image"
                          ? theme === "dark"
                            ? "bg-white/10 text-white font-medium"
                            : "bg-primary/10 text-primary font-medium"
                          : theme === "dark"
                            ? "text-zinc-400 hover:bg-white/5 hover:text-zinc-200"
                            : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                      }`}
                    >
                      Image
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {loading || isTyping ? (
          <button
            type="button"
            onClick={onStop}
            className="w-8 h-8 min-w-8 shrink-0 rounded-full bg-linear-to-r from-red-500 to-rose-600 flex items-center justify-center text-white cursor-pointer touch-manipulation hover:opacity-90 active:scale-95 transition-all shadow-md animate-pulse mb-0.5"
            title="Stop generation"
          >
            <FaSquare size={11} />
          </button>
        ) : prompt.trim() || mediaFile ? (
          <button
            type="submit"
            className="w-8 h-8 min-w-8 shrink-0 rounded-full bg-linear-to-r from-[#00E5FF] to-[#0096FF] flex items-center justify-center text-white cursor-pointer touch-manipulation hover:opacity-90 active:scale-95 transition-all shadow-md mb-0.5"
            title="Send message"
          >
            <IoSend size={14} className="translate-x-px" />
          </button>
        ) : (
          <button
            type="button"
            onClick={toggleRecording}
            className={`p-2 shrink-0 rounded-full transition-all touch-manipulation cursor-pointer mb-0.5
            ${
              isRecording
                ? "text-white animate-pulse bg-linear-to-r from-[#00E5FF] to-[#0096FF]"
                : "text-gray-500 dark:text-zinc-400 hover:text-primary dark:hover:text-white"
            }`}
          >
            <FaMicrophone size={16} />
          </button>
        )}
      </form>

      <Camera
        isOpen={isCameraOpen}
        onClose={() => setIsCameraOpen(false)}
        onCapture={handleCameraCapture}
        theme={theme}
      />
    </div>
  );
};

export default Chatbot;
