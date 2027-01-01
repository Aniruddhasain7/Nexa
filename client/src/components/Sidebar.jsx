import { useState } from "react";
import { useAppContext } from "../context/AppContext";
import logo_full from "../assets/logo_full.png";
import logo_full_dark from "../assets/logo_full_dark.png";
import moment from "moment";
import toast from "react-hot-toast";
import {
  FiSearch,
  FiTrash2,
  FiEdit2,
  FiCheck,
  FiImage,
  FiSettings,
  FiSidebar,
  FiX,
} from "react-icons/fi";

const getChatTitle = (chat) => {
  if (chat.name && chat.name !== "New Chat") return chat.name;
  if (chat.messages?.length > 0) return chat.messages[0]?.content?.slice(0, 32);
  return chat.name || "New Chat";
};

const Sidebar = ({ isMenuOpen, setIsMenuOpen, isSidebarOpen, setIsSidebarOpen }) => {
  const {
    chats,
    setSelectedChat,
    theme,
    user,
    navigate,
    createNewChat,
    axios,
    setChats,
    fetchUserChats,
    token,
    setIsSettingsOpen,
    setActiveSettingsTab,
  } = useAppContext();
  const [search, setSearch] = useState("");
  const [editingChatId, setEditingChatId] = useState(null);
  const [editingName, setEditingName] = useState("");

  const startEditing = (e, chat) => {
    e.stopPropagation();
    setEditingChatId(chat._id);
    setEditingName(getChatTitle(chat));
  };

  const cancelEditing = (e) => {
    if (e) e.stopPropagation();
    setEditingChatId(null);
    setEditingName("");
  };

  const saveChatName = async (e, chatId) => {
    if (e) e.stopPropagation();
    const trimmed = editingName.trim();
    if (!trimmed) {
      toast.error("Chat name cannot be empty");
      return;
    }

    try {
      const { data } = await axios.post(
        "/api/chat/rename",
        { chatId, name: trimmed },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (data.success) {
        setChats((prev) =>
          prev.map((chat) =>
            chat._id === chatId ? { ...chat, name: data.chat.name } : chat
          )
        );
        setSelectedChat((prev) =>
          prev?._id === chatId ? { ...prev, name: data.chat.name } : prev
        );
        toast.success(data.message || "Chat renamed");
        setEditingChatId(null);
        setEditingName("");
      } else {
        toast.error(data.message || "Failed to rename chat");
      }
    } catch (error) {
      toast.error(error.response?.data?.message || error.message);
    }
  };

  const deleteChat = async (e, chatId) => {
    try {
      e.stopPropagation();
      const confirm = window.confirm("Are you sure you want to delete this chat?");
      if (!confirm) return;

      const { data } = await axios.post(
        "/api/chat/delete",
        { chatId },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (data.success) {
        setChats((prev) => prev.filter((chat) => chat._id !== chatId));
        toast.success(data.message || "Chat deleted");
        await fetchUserChats();
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      toast.error(error.message);
    }
  };

  return (
    <>
      {isMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs md:hidden"
          onClick={() => setIsMenuOpen(false)}
          aria-hidden="true"
        />
      )}
      <div
        className={`h-dvh shrink-0 overflow-hidden transition-all duration-300 ease-in-out max-md:fixed max-md:inset-y-0 max-md:left-0 max-md:z-50 ${
          !isMenuOpen && "max-md:-translate-x-full"
        } ${
          isSidebarOpen
            ? "md:w-72 md:opacity-100 md:border-r md:border-[#80609F]/30"
            : "md:w-0 md:opacity-0 md:border-r-0 md:pointer-events-none"
        } max-md:border-r max-md:border-[#80609F]/30`}
      >
        <div className="relative flex flex-col h-dvh w-72 max-w-[85vw] shrink-0 px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] bg-white/95 max-md:dark:bg-[#141317]/95 md:bg-transparent md:dark:bg-transparent md:dark:bg-linear-to-b md:dark:from-[#242124]/30 md:dark:to-[#000000]/30 backdrop-blur-3xl">
          <div className="flex items-center justify-between gap-2">
            <img
              src={theme === "dark" ? logo_full : logo_full_dark}
              alt="Nexa Logo"
              className="w-full max-w-32 md:max-w-36"
            />
            <button
              type="button"
              onClick={() => setIsSidebarOpen(false)}
              className="hidden md:inline-flex p-1.5 rounded-lg text-gray-600 dark:text-gray-300 hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              aria-label="Hide sidebar"
              title="Hide sidebar"
            >
              <FiSidebar size={18} />
            </button>
          </div>
        <button
          onClick={() => {
            createNewChat();
            setIsMenuOpen(false);
          }}
          className="flex justify-center items-center w-full py-2 mt-6 md:mt-8 text-white bg-linear-to-r from-[#00E5FF] to-[#0096FF] text-sm font-medium rounded-md cursor-pointer shadow-md hover:opacity-95 transition-opacity"
        >
          <span className="mr-2 text-xl font-bold">+</span>New Chat
        </button>

      <div className="flex items-center gap-2 p-2.5 mt-4 border border-gray-400 dark:border-white/20 rounded-md">
        <FiSearch className="text-gray-400 text-base shrink-0" />
        <input
          onChange={(e) => setSearch(e.target.value)}
          value={search}
          type="text"
          placeholder="Search conversation"
          className="text-base md:text-xs placeholder:text-gray-400 outline-none w-full bg-transparent text-gray-900 dark:text-white"
        />
      </div>

      {chats.length > 0 && (
        <p className="mt-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
          Recent Chats
        </p>
      )}

      <div className="flex-1 overflow-y-auto overscroll-y-contain mt-2 text-sm space-y-2.5">
        {chats
          .filter((chat) => {
            const q = search.toLowerCase();
            return (
              getChatTitle(chat).toLowerCase().includes(q) ||
              (chat.messages?.[0]?.content || "").toLowerCase().includes(q)
            );
          })
          .map((chat) => {
            const isEditing = editingChatId === chat._id;
            return (
              <div
                onClick={() => {
                  if (isEditing) return;
                  navigate("/");
                  setSelectedChat(chat);
                  setIsMenuOpen(false);
                }}
                key={chat._id}
                className="p-2.5 px-3.5 dark:bg-[#31407c]/10 border border-gray-300 dark:border-[#60899f]/15 rounded-md cursor-pointer flex justify-between items-center group hover:border-[#00E5FF]/40 transition-colors"
              >
                {isEditing ? (
                  <div
                    className="flex items-center gap-1.5 w-full min-w-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      type="text"
                      value={editingName}
                      onChange={(e) => setEditingName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          saveChatName(e, chat._id);
                        } else if (e.key === "Escape") {
                          cancelEditing(e);
                        }
                      }}
                      autoFocus
                      maxLength={60}
                      className="flex-1 min-w-0 text-xs px-2 py-1 rounded border border-[#00E5FF]/60 bg-white dark:bg-[#1e1d24] text-gray-900 dark:text-white outline-none"
                    />
                    <button
                      type="button"
                      onClick={(e) => saveChatName(e, chat._id)}
                      className="p-1 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 rounded cursor-pointer shrink-0"
                      title="Save name"
                    >
                      <FiCheck size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={cancelEditing}
                      className="p-1 text-gray-500 dark:text-gray-400 hover:bg-gray-500/10 rounded cursor-pointer shrink-0"
                      title="Cancel"
                    >
                      <FiX size={14} />
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="min-w-0 flex-1 mr-2">
                      <p className="truncate text-xs font-medium text-gray-800 dark:text-gray-200">
                        {getChatTitle(chat)}
                      </p>
                      <p className="text-[10px] text-gray-500 dark:text-[#B1A6C0] mt-0.5">
                        {moment(chat.updatedAt).fromNow()}
                      </p>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                      <button
                        type="button"
                        className="p-1.5 text-gray-400 hover:text-cyan-600 dark:text-gray-400 dark:hover:text-cyan-400 transition-all cursor-pointer rounded-md hover:bg-cyan-500/10"
                        title="Rename chat"
                        onClick={(e) => startEditing(e, chat)}
                      >
                        <FiEdit2 size={13} />
                      </button>
                      <button
                        type="button"
                        className="p-1.5 text-gray-400 hover:text-red-500 dark:text-gray-400 dark:hover:text-red-400 transition-all cursor-pointer rounded-md hover:bg-red-500/10"
                        title="Delete chat"
                        onClick={(e) => deleteChat(e, chat._id)}
                      >
                        <FiTrash2 size={14} />
                      </button>
                    </div>
                  </>
                )}
              </div>
            );
          })}
      </div>

      <div
        onClick={() => {
          navigate("/media");
          setIsMenuOpen(false);
        }}
        className="flex items-center gap-3 p-2.5 mt-3 border border-gray-300 dark:border-white/15 rounded-md cursor-pointer hover:bg-gray-100 dark:hover:bg-white/5 transition-all"
      >
        <FiImage size={17} className="text-cyan-600 dark:text-cyan-400 shrink-0" />
        <div className="flex flex-col text-xs font-medium text-gray-800 dark:text-gray-200">
          <p>My Media & Files</p>
        </div>
      </div>

      <div
        onClick={() => {
          setIsSettingsOpen(true);
          setIsMenuOpen(false);
        }}
        className="flex items-center gap-3 p-2.5 mt-2 border border-gray-300 dark:border-white/15 rounded-md cursor-pointer hover:bg-gray-100 dark:hover:bg-white/5 transition-all group"
      >
        <FiSettings
          size={17}
          className="text-cyan-600 dark:text-cyan-400"
        />
        <div className="flex flex-col text-xs font-medium text-gray-800 dark:text-gray-200">
          <p>Settings</p>
        </div>
      </div>

      <div
        onClick={() => {
          setActiveSettingsTab("account");
          setIsSettingsOpen(true);
          setIsMenuOpen(false);
        }}
        className="flex items-center gap-3 p-2.5 mt-2 border border-gray-300 dark:border-white/15 rounded-md cursor-pointer hover:bg-gray-100 dark:hover:bg-white/5 transition-all group"
        title="Open Profile Settings"
      >
        <div className="w-8 h-8 min-w-8 rounded-full bg-linear-to-r from-[#00E5FF] to-[#0096FF] flex items-center justify-center text-white text-xs font-bold shadow-xs">
          {user.name?.charAt(0)?.toUpperCase()}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold dark:text-gray-100 truncate">
            {user.name}
          </p>
        </div>
      </div>

      <button
        onClick={() => setIsMenuOpen(false)}
        className="absolute top-[max(0.75rem,env(safe-area-inset-top))] right-3 p-1.5 rounded-lg md:hidden text-gray-700 dark:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer touch-manipulation"
        aria-label="Close menu"
      >
        <FiX size={20} />
      </button>
        </div>
      </div>
    </>
  );
};

export default Sidebar;
