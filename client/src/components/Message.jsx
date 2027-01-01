import { useEffect, useRef, useState } from "react";
import { useAppContext } from "../context/AppContext";
import moment from "moment";
import Markdown from "react-markdown";
import Prism from "prismjs";
import { FaFilePdf } from "react-icons/fa";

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

const Message = ({ message, onTypingTick, onTypingComplete, stopTyping }) => {
  const { user } = useAppContext();
  const messageRef = useRef(null);
  const indexRef = useRef(0);
  const lastFrameRef = useRef(0);
  const onTypingTickRef = useRef(onTypingTick);
  const onTypingCompleteRef = useRef(onTypingComplete);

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
        <div className="flex items-start justify-end my-3 sm:my-4 gap-2 min-w-0">
          <div className="flex flex-col gap-1 p-2.5 px-3 sm:p-3 sm:px-4 bg-sky-50/90 border border-sky-200/80 dark:border-0 dark:bg-[#1f2430] dark:backdrop-blur-md shadow-xs dark:shadow-md dark:shadow-black/30 rounded-2xl max-w-[85%] sm:max-w-2xl min-w-0">
            <MediaAttachment
              mediaUrl={message.mediaUrl}
              mediaType={message.mediaType}
              isLocal={isLocal}
            />

            {message.content && (
              <p className="text-sm text-slate-900 dark:text-slate-100 leading-relaxed whitespace-pre-wrap wrap-break-word first-letter:uppercase">
                {message.content}
              </p>
            )}

            <span className="text-[11px] sm:text-xs text-sky-700/60 dark:text-slate-400 mt-0.5">
              {moment(message.timestamp).fromNow()}
            </span>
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
              <Markdown>{displayedContent}</Markdown>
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
