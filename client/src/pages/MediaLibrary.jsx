import { useEffect, useMemo, useState } from "react";
import { useAppContext } from "../context/AppContext";
import moment from "moment";
import toast from "react-hot-toast";
import {
  FiSearch,
  FiImage,
  FiFileText,
  FiDownload,
  FiMessageSquare,
  FiExternalLink,
  FiX,
  FiLayers,
  FiCamera,
} from "react-icons/fi";
import { LuSparkles } from "react-icons/lu";
import { FaFilePdf } from "react-icons/fa";

const CATEGORIES = [
  { id: "all", label: "All Media", icon: FiLayers },
  { id: "generated", label: "AI Generated", icon: LuSparkles },
  { id: "uploads", label: "Uploads & Camera", icon: FiCamera },
  { id: "documents", label: "Documents", icon: FiFileText },
];

const MediaLibrary = ({ isSidebarOpen = true }) => {
  const { chats, setSelectedChat, navigate } = useAppContext();
  const [activeCategory, setActiveCategory] = useState("all");
  const [search, setSearch] = useState("");
  const [previewItem, setPreviewItem] = useState(null);

  useEffect(() => {
    if (!previewItem) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setPreviewItem(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [previewItem]);

  const mediaItems = useMemo(() => {
    const items = [];

    for (const chat of chats) {
      const messages = chat.messages || [];
      messages.forEach((msg, idx) => {
        if (msg.isImage && msg.content) {
          const prevMsg = idx > 0 ? messages[idx - 1] : null;
          const prompt =
            prevMsg?.role === "user" && prevMsg.content
              ? prevMsg.content
              : chat.name || "AI Generated Image";

          items.push({
            id: `${chat._id}-gen-${idx}`,
            category: "generated",
            type: "image",
            url: msg.content,
            title: prompt,
            chatId: chat._id,
            chatName: chat.name || "New Chat",
            chatObj: chat,
            timestamp: msg.timestamp || chat.updatedAt,
          });
        } else if (msg.mediaUrl) {
          const isImg = msg.mediaType === "image";
          items.push({
            id: `${chat._id}-att-${idx}`,
            category: isImg ? "uploads" : "documents",
            type: msg.mediaType || "file",
            url: msg.mediaUrl,
            title:
              msg.content ||
              (isImg
                ? "Uploaded Image"
                : msg.mediaType === "pdf"
                  ? "PDF Document"
                  : "Attached File"),
            chatId: chat._id,
            chatName: chat.name || "New Chat",
            chatObj: chat,
            timestamp: msg.timestamp || chat.updatedAt,
          });
        }
      });
    }

    return items.sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
  }, [chats]);

  const counts = useMemo(() => {
    return {
      all: mediaItems.length,
      generated: mediaItems.filter((i) => i.category === "generated").length,
      uploads: mediaItems.filter((i) => i.category === "uploads").length,
      documents: mediaItems.filter((i) => i.category === "documents").length,
    };
  }, [mediaItems]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return mediaItems.filter((item) => {
      const matchesCategory =
        activeCategory === "all" || item.category === activeCategory;
      if (!matchesCategory) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.chatName.toLowerCase().includes(q) ||
        item.type.toLowerCase().includes(q)
      );
    });
  }, [mediaItems, activeCategory, search]);

  const openInChat = (item) => {
    setSelectedChat(item.chatObj);
    setPreviewItem(null);
    navigate("/");
  };

  const handleDownload = async (e, item) => {
    e.stopPropagation();
    try {
      const response = await fetch(item.url);
      if (!response.ok) throw new Error("Download failed");
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const ext =
        item.type === "pdf"
          ? "pdf"
          : item.type === "image"
            ? "png"
            : "txt";
      const safeName = (item.title || "nexa-media")
        .slice(0, 32)
        .replace(/[^a-z0-9_-]+/gi, "-")
        .toLowerCase();
      link.href = blobUrl;
      link.download = `${safeName || "nexa-asset"}.${ext}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(blobUrl);
    } catch {
      window.open(item.url, "_blank", "noopener,noreferrer");
      toast("Opened file in new tab");
    }
  };

  return (
    <div
      className={`flex-1 min-w-0 h-full overflow-y-auto overscroll-y-contain p-4 pt-[max(3.5rem,calc(env(safe-area-inset-top)+3rem))] md:p-6 ${
        isSidebarOpen ? "md:pt-8" : "md:pt-16"
      } xl:px-12 2xl:px-16 pb-[max(1.5rem,env(safe-area-inset-bottom))] transition-[padding] duration-300`}
    >
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-semibold text-gray-900 dark:text-white tracking-tight">
              My Media & Files
            </h2>
            <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-1">
              Browse AI-generated images, camera snapshots, uploads, and documents from your chats.
            </p>
          </div>

          <div className="flex items-center gap-2 px-3 py-2 rounded-xl border border-gray-300 dark:border-white/15 bg-white/70 dark:bg-white/5 w-full sm:w-72">
            <FiSearch className="text-gray-400 shrink-0" size={15} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search prompts, chats, files..."
              className="w-full text-base sm:text-xs bg-transparent outline-none text-gray-900 dark:text-white placeholder:text-gray-400"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 cursor-pointer"
                aria-label="Clear search"
              >
                <FiX size={14} />
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-nowrap sm:flex-wrap items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
          {CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const isActive = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                className={`inline-flex items-center gap-2 px-3 py-2 sm:px-3.5 rounded-xl text-xs font-medium transition-all cursor-pointer border shrink-0 whitespace-nowrap ${
                  isActive
                    ? "bg-linear-to-r from-[#00E5FF]/15 to-[#0096FF]/15 text-[#0084FF] dark:text-[#00E5FF] border-[#0096FF]/40 shadow-xs"
                    : "bg-gray-50 dark:bg-white/5 text-gray-600 dark:text-gray-400 border-gray-200 dark:border-white/10 hover:bg-gray-100 dark:hover:bg-white/10"
                }`}
              >
                <Icon size={14} />
                <span>{cat.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-semibold ${
                    isActive
                      ? "bg-[#0096FF]/20 text-[#0084FF] dark:text-[#00E5FF]"
                      : "bg-gray-200/80 dark:bg-white/10 text-gray-600 dark:text-gray-300"
                  }`}
                >
                  {counts[cat.id]}
                </span>
              </button>
            );
          })}
        </div>

        {filteredItems.length > 0 ? (
          <div className="grid grid-cols-1 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4 pb-8">
            {filteredItems.map((item) => {
              const isImage = item.type === "image";
              const isPdf = item.type === "pdf";

              return (
                <div
                  key={item.id}
                  onClick={() =>
                    isImage
                      ? setPreviewItem(item)
                      : window.open(item.url, "_blank", "noopener,noreferrer")
                  }
                  className="group relative flex flex-col rounded-2xl overflow-hidden border border-gray-200 dark:border-white/10 bg-white dark:bg-white/4 hover:border-cyan-500/40 shadow-xs hover:shadow-lg transition-all duration-200 cursor-pointer"
                >
                  {isImage ? (
                    <div className="relative h-48 bg-gray-100 dark:bg-black/30 overflow-hidden">
                      <img
                        src={item.url}
                        alt={item.title}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-black/60 backdrop-blur-md text-white border border-white/15">
                        {item.category === "generated" ? (
                          <>
                            <LuSparkles size={10} className="text-cyan-400" />
                            AI Image
                          </>
                        ) : (
                          <>
                            <FiCamera size={10} className="text-blue-400" />
                            Upload
                          </>
                        )}
                      </span>
                    </div>
                  ) : (
                    <div className="relative h-48 flex flex-col items-center justify-center p-5 bg-linear-to-br from-gray-50 to-gray-100 dark:from-[#1b1922] dark:to-[#131218] border-b border-gray-200/70 dark:border-white/10">
                      <div
                        className={`w-14 h-14 rounded-2xl flex items-center justify-center mb-3 border ${
                          isPdf
                            ? "bg-red-500/10 border-red-500/30 text-red-500"
                            : "bg-cyan-500/10 border-cyan-500/30 text-cyan-500"
                        }`}
                      >
                        {isPdf ? (
                          <FaFilePdf size={26} />
                        ) : (
                          <FiFileText size={26} />
                        )}
                      </div>
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                        {isPdf ? "PDF Document" : "Text / File"}
                      </span>
                      <span className="text-[10px] text-cyan-600 dark:text-cyan-400 mt-1 flex items-center gap-1">
                        Open file <FiExternalLink size={10} />
                      </span>
                    </div>
                  )}

                  <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <p className="text-xs font-medium text-gray-800 dark:text-gray-100 line-clamp-2 leading-relaxed">
                        {item.title}
                      </p>
                      <p className="text-[10px] text-gray-500 dark:text-gray-400 mt-1.5 truncate">
                        {item.chatName} &bull; {moment(item.timestamp).fromNow()}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-gray-200/70 dark:border-white/10">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openInChat(item);
                        }}
                        className="inline-flex items-center gap-1.5 text-[11px] font-medium text-cyan-600 dark:text-cyan-400 hover:underline cursor-pointer"
                      >
                        <FiMessageSquare size={12} />
                        Open in Chat
                      </button>

                      <button
                        type="button"
                        onClick={(e) => handleDownload(e, item)}
                        className="p-1.5 rounded-lg text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                        title="Download"
                        aria-label="Download asset"
                      >
                        <FiDownload size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-20 px-4 text-center rounded-2xl border border-dashed border-gray-300 dark:border-white/15 bg-gray-50/50 dark:bg-white/2">
            <div className="w-14 h-14 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-500 mb-4">
              <FiImage size={26} />
            </div>
            <h3 className="text-sm font-semibold text-gray-800 dark:text-gray-200">
              {mediaItems.length === 0
                ? "No media or files yet"
                : "No matching items found"}
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 max-w-sm mt-1.5 leading-relaxed">
              {mediaItems.length === 0
                ? "Generate AI images, snap a camera photo, or upload PDFs and files inside any chat—they will automatically appear here."
                : "Try clearing your search or switching to a different category filter."}
            </p>
            {mediaItems.length === 0 && (
              <button
                type="button"
                onClick={() => navigate("/")}
                className="mt-4 px-4 py-2 text-xs font-medium text-white bg-linear-to-r from-[#00E5FF] to-[#0096FF] rounded-xl shadow-sm hover:opacity-90 transition-opacity cursor-pointer"
              >
                Start a Chat
              </button>
            )}
          </div>
        )}
      </div>

      {previewItem && (
        <div
          onClick={() => setPreviewItem(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/80 backdrop-blur-md"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-3xl max-h-[92dvh] flex flex-col rounded-2xl bg-white dark:bg-[#18161b] border border-gray-200 dark:border-white/10 shadow-2xl overflow-hidden"
          >
            <button
              type="button"
              onClick={() => setPreviewItem(null)}
              className="absolute top-3 right-3 z-10 p-2 rounded-lg bg-black/50 text-white hover:bg-black/70 transition-colors cursor-pointer"
              aria-label="Close preview"
            >
              <FiX size={18} />
            </button>

            <div className="flex-1 min-h-0 bg-black/90 flex items-center justify-center overflow-hidden">
              <img
                src={previewItem.url}
                alt={previewItem.title}
                className="max-h-[58dvh] sm:max-h-[68vh] w-auto object-contain"
              />
            </div>

            <div className="p-4 sm:p-5 pb-[max(1rem,env(safe-area-inset-bottom))] flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-gray-200 dark:border-white/10">
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-medium text-gray-900 dark:text-white line-clamp-2">
                  {previewItem.title}
                </p>
                <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
                  {previewItem.chatName} &bull;{" "}
                  {moment(previewItem.timestamp).format("MMM D, YYYY • h:mm A")}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={(e) => handleDownload(e, previewItem)}
                  className="flex-1 sm:flex-initial justify-center px-3.5 py-2 text-xs font-medium text-gray-700 dark:text-gray-200 bg-gray-100 dark:bg-white/10 hover:bg-gray-200 dark:hover:bg-white/15 rounded-xl transition-colors cursor-pointer inline-flex items-center gap-1.5"
                >
                  <FiDownload size={14} />
                  Download
                </button>
                <button
                  type="button"
                  onClick={() => openInChat(previewItem)}
                  className="flex-1 sm:flex-initial justify-center px-3.5 py-2 text-xs font-medium text-white bg-linear-to-r from-[#00E5FF] to-[#0096FF] rounded-xl hover:opacity-90 transition-opacity cursor-pointer inline-flex items-center gap-1.5"
                >
                  <FiMessageSquare size={14} />
                  Open in Chat
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MediaLibrary;
