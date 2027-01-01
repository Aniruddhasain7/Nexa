import { useEffect, useRef, useState } from "react";
import { useAppContext } from "../context/AppContext";
import moment from "moment";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";
import Prism from "prismjs";
import { FaFilePdf, FaCopy, FaCheck, FaPen } from "react-icons/fa";

const MediaAttachment = ({ mediaUrl, mediaType, isLocal }) => {
  if (!mediaUrl) return null;

  if (mediaType === "image") {
    return (
      <img
        src={mediaUrl}
        alt="attachment"
        className={`w-full max-w-[260px] sm:max-w-xs rounded-xl mt-1 border border-primary/20 shadow
          ${isLocal ? "opacity-70" : "opacity-100"} transition-opacity`}
      />
    );
  }

  if (mediaType === "pdf") {
    return (
      <a
        href={mediaUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={`flex items-center gap-2.5 mt-1 px-3.5 py-2.5 rounded-xl
          bg-red-500/10 dark:bg-red-950/30 border border-red-500/30
          text-xs text-red-500 hover:bg-red-500/20 transition-all w-fit shadow-xs
          ${isLocal ? "opacity-70" : "opacity-100"}`}
      >
        <FaFilePdf className="text-base text-red-500 shrink-0" />
        <div className="flex flex-col">
          <span className="font-semibold text-red-500">PDF Document</span>
          <span className="text-[10px] text-gray-500 dark:text-gray-400 underline underline-offset-2">
            Click to view document
          </span>
        </div>
      </a>
    );
  }

  return (
    <a
      href={mediaUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center gap-2 mt-1 px-3 py-2 rounded-xl
        bg-primary/10 dark:bg-[#27272a]/70 border border-primary/20 dark:border-white/10
        text-xs text-primary dark:text-cyan-300 hover:opacity-80 transition-opacity w-fit"
    >
      <span>📎</span>
      <span className="underline underline-offset-2">View attached file</span>
    </a>
  );
};

const CodeBlock = ({ className, children, ...props }) => {
  const [copied, setCopied] = useState(false);
  const match = /language-([\w-]+)/.exec(className || "");
  const isBlock = Boolean(match) || String(children).includes("\n");

  if (!isBlock) {
    return (
      <code className={className} {...props}>
        {children}
      </code>
    );
  }

  const language = match ? match[1] : "code";
  const codeText = String(children).replace(/\n$/, "");

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(codeText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <div className="my-3 rounded-xl overflow-hidden border border-slate-200/80 dark:border-white/10 bg-[#2d2d2d]">
      <div className="flex items-center justify-between px-3 py-1.5 bg-slate-100 dark:bg-zinc-900/90 border-b border-slate-200/80 dark:border-white/10 text-[11px] text-slate-600 dark:text-zinc-400">
        <span className="uppercase tracking-wide font-medium">{language}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md hover:bg-slate-200/70 dark:hover:bg-white/10 text-slate-600 dark:text-zinc-300 transition-colors cursor-pointer"
          title="Copy code"
        >
          {copied ? (
            <>
              <FaCheck size={10} className="text-emerald-500" />
              <span className="text-emerald-500">Copied</span>
            </>
          ) : (
            <>
              <FaCopy size={10} />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className={`!m-0 !rounded-none ${className || ""}`}>
        <code className={className} {...props}>
          {codeText}
        </code>
      </pre>
    </div>
  );
};

const markdownComponents = {
  a: ({ href, children, ...props }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      {...props}
    >
      {children}
    </a>
  ),
  pre: ({ children }) => <>{children}</>,
  code: CodeBlock,
};

const Message = ({
  message,
  onTypingTick,
  onTypingComplete,
  stopTyping,
  onEditMessage,
  disableEdit,
}) => {
  const { user } = useAppContext();
  const messageRef = useRef(null);
  const indexRef = useRef(0);
  const lastFrameRef = useRef(0);
  const onTypingTickRef = useRef(onTypingTick);
  const onTypingCompleteRef = useRef(onTypingComplete);

  const [isEditing, setIsEditing] = useState(false);
  const [editedText, setEditedText] = useState(message.content || "");

  const handleStartEdit = () => {
    setEditedText(message.content || "");
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
    setEditedText(message.content || "");
  };

  const handleSaveEdit = () => {
    const trimmed = editedText.trim();
    if (!trimmed || !onEditMessage) return;
    setIsEditing(false);
    onEditMessage(trimmed);
  };

  useEffect(() => {
    onTypingTickRef.current = onTypingTick;
    onTypingCompleteRef.current = onTypingComplete;
  });

  const fullText = message.content || "";
  const shouldAnimate = Boolean(
    message.role === "assistant" && message._animate && !message.isImage && fullText
  );

  const [typingState, setTypingState] = useState({ source: fullText, length: 0 });
  const currentLength = typingState.source === fullText ? typingState.length : 0;
  const displayedContent = shouldAnimate ? fullText.slice(0, currentLength) : fullText;
  const isTyping = shouldAnimate && !stopTyping && currentLength < fullText.length;

  useEffect(() => {
    if (!shouldAnimate || stopTyping) return;

    indexRef.current = 0;
    lastFrameRef.current = 0;

    let rafId;
    const chunkSize = Math.max(2, Math.min(18, Math.ceil(fullText.length / 180)));
    const tickInterval = 18;

    const step = (timestamp) => {
      if (!lastFrameRef.current || timestamp - lastFrameRef.current >= tickInterval) {
        lastFrameRef.current = timestamp;
        const nextIndex = Math.min(indexRef.current + chunkSize, fullText.length);
        indexRef.current = nextIndex;
        setTypingState({ source: fullText, length: nextIndex });
        onTypingTickRef.current?.();

        if (nextIndex >= fullText.length) {
          onTypingCompleteRef.current?.();
          return;
        }
      }
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [fullText, shouldAnimate, stopTyping]);

  useEffect(() => {
    if (shouldAnimate && stopTyping) {
      onTypingCompleteRef.current?.(fullText.slice(0, indexRef.current));
    }
  }, [stopTyping, shouldAnimate, fullText]);

  useEffect(() => {
    if (!message.isImage && !isTyping && messageRef.current) {
      Prism.highlightAllUnder(messageRef.current);
    }
  }, [displayedContent, message.isImage, isTyping]);

  const isLocal = message._isLocal;

  return (
    <div ref={messageRef}>
      {message.role === "user" ? (
        <div className="flex items-start justify-end my-3 sm:my-4 gap-2 min-w-0 group">
          <div className="flex flex-col gap-1 p-2.5 px-3 sm:p-3 sm:px-4 bg-sky-50/90 border border-sky-200/80 dark:border-0 dark:bg-[#1f2430] dark:backdrop-blur-md shadow-xs dark:shadow-md dark:shadow-black/30 rounded-2xl max-w-[85%] sm:max-w-2xl min-w-0">
            <MediaAttachment
              mediaUrl={message.mediaUrl}
              mediaType={message.mediaType}
              isLocal={isLocal}
            />

            {isEditing ? (
              <div className="flex flex-col gap-2 min-w-[200px] sm:min-w-[320px]">
                <textarea
                  value={editedText}
                  onChange={(e) => setEditedText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleSaveEdit();
                    } else if (e.key === "Escape") {
                      handleCancelEdit();
                    }
                  }}
                  rows={Math.min(8, Math.max(2, editedText.split("\n").length))}
                  autoFocus
                  className="w-full text-sm text-slate-900 dark:text-slate-100 bg-white/80 dark:bg-[#141720] border border-sky-300 dark:border-white/15 rounded-xl px-2.5 py-2 outline-none resize-y leading-relaxed"
                />
                <div className="flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={handleCancelEdit}
                    className="px-2.5 py-1 text-xs rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveEdit}
                    disabled={!editedText.trim()}
                    className="px-3 py-1 text-xs font-medium rounded-lg text-white bg-linear-to-r from-[#00E5FF] to-[#0096FF] hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer"
                  >
                    Send
                  </button>
                </div>
              </div>
            ) : (
              <>
                {message.content && (
                  <p className="text-sm text-slate-900 dark:text-slate-100 leading-relaxed whitespace-pre-wrap wrap-break-word first-letter:uppercase">
                    {message.content}
                  </p>
                )}

                <div className="flex items-center justify-between gap-3 mt-0.5">
                  <span className="text-[11px] sm:text-xs text-sky-700/60 dark:text-slate-400">
                    {moment(message.timestamp).fromNow()}
                  </span>
                  {onEditMessage && !isLocal && (
                    <button
                      type="button"
                      onClick={handleStartEdit}
                      disabled={disableEdit}
                      className="p-1 text-sky-700/60 hover:text-sky-800 dark:text-slate-400 dark:hover:text-cyan-300 rounded transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed md:opacity-0 md:group-hover:opacity-100"
                      title="Edit and resend"
                    >
                      <FaPen size={10} />
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
          <div className="w-7 h-7 min-w-7 sm:w-8 sm:h-8 sm:min-w-8 rounded-full bg-linear-to-r from-[#00E5FF] to-[#0096FF] flex items-center justify-center text-white text-xs font-semibold shrink-0">
            {user?.name?.charAt(0)?.toUpperCase()}
          </div>
        </div>
      ) : (
        <div
          className="inline-flex flex-col gap-2 py-2.5 sm:py-3 w-full max-w-full min-w-0 overflow-x-auto bg-transparent my-3 sm:my-4"
        >
          {message.isImage ? (
            <img
              src={message.content}
              alt="Generated image"
              className="w-full max-w-full sm:max-w-md mt-1 sm:mt-2 rounded-xl"
            />
          ) : (
            <div
              className={`text-sm text-gray-900 dark:text-zinc-200 reset-tw leading-relaxed min-w-0 ${
                isTyping ? "typing-cursor" : ""
              }`}
            >
              <Markdown
                remarkPlugins={[remarkGfm, remarkMath]}
                rehypePlugins={[rehypeKatex]}
                components={markdownComponents}
              >
                {displayedContent}
              </Markdown>
            </div>
          )}
          {!isTyping && (
            <span className="text-[11px] sm:text-xs text-gray-500 dark:text-zinc-400 mt-0.5">
              {moment(message.timestamp).fromNow()}
            </span>
          )}
        </div>
      )}
    </div>
  );
};

export default Message;
