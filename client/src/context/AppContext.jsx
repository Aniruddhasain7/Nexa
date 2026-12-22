import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import toast from "react-hot-toast";

const serverUrl = (import.meta.env.VITE_SERVER_URL || "").replace(/\/+$/, "");
axios.defaults.baseURL = serverUrl;

const WAKE_UP_MAX_ATTEMPTS = 4;
const WAKE_UP_RETRY_DELAYS_MS = [5000, 10000, 15000];
const WAKE_UP_TIMEOUT_MS = 45000;
const WAKE_UP_DETECT_DELAY_MS = 2500;
const WAKE_UP_COOLDOWN_MS = 15000;

const isTimeoutError = (error) =>
  error?.code === "ECONNABORTED" || error?.code === "ETIMEDOUT";

const isWakeUpError = (error) => {
  if (!error) return false;
  if (typeof navigator !== "undefined" && !navigator.onLine) return false;
  const status = error.response?.status;
  if (status) {
    return status === 502 || status === 503 || status === 504;
  }
  return true;
};

const getServerErrorMessage = (error) => {
  if (!serverUrl) {
    return "Server URL is not configured. Please check deployment settings.";
  }
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return "No internet connection. Please check your network and try again.";
  }
  const status = error?.response?.status;
  if (status === 429) {
    return "Too many requests. Please wait a moment and try again.";
  }
  if (status >= 502 && status <= 504) {
    return "Server is currently unavailable. Please try again later.";
  }
  if (status) {
    return error.response?.data?.message || `Server error (${status}). Please try again later.`;
  }
  return "Unable to reach the server. Please check your network connection.";
};

const AppContext = createContext();

export const AppContextProvider = ({ children }) => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [chats, setChats] = useState([]);
  const [selectedChat, setSelectedChat] = useState(null);
  const [theme, setTheme] = useState(localStorage.getItem("theme") || "light");
  const [token, setToken] = useState(localStorage.getItem("token") || null);
  const [loadingUser, setLoadingUser] = useState(() =>
    Boolean(localStorage.getItem("token"))
  );
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [isWakingServer, setIsWakingServer] = useState(false);
  const [serverError, setServerError] = useState(null);
  const wakeUpPromiseRef = useRef(null);
  const lastWakeUpFailureRef = useRef(0);
  const isMountedRef = useRef(true);
  const fetchingTokenRef = useRef(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [activeSettingsTab, setActiveSettingsTab] = useState("account");
  const [autoScroll, setAutoScroll] = useState(
    localStorage.getItem("nexa_auto_scroll") !== "false"
  );
  const [sendWithEnter, setSendWithEnter] = useState(
    localStorage.getItem("nexa_send_with_enter") !== "false"
  );

  const logout = () => {
    localStorage.removeItem("token");
    setToken(null);
    setUser(null);
    setChats([]);
    setSelectedChat(null);
    setIsSettingsOpen(false);
    toast.success("Logged out successfully");
  };

  const updateUserName = async (newName) => {
    try {
      if (!token) return { success: false, message: "Not authenticated" };
      if (!newName || !newName.trim()) {
        toast.error("Name cannot be empty");
        return { success: false };
      }
      const { data } = await axios.post(
        "/api/user/update-profile",
        { name: newName.trim() },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (data.success) {
        setUser(data.user);
        setChats((prev) =>
          prev.map((c) => ({ ...c, userName: data.user.name }))
        );
        toast.success(data.message || "Profile updated successfully");
        return { success: true, user: data.user };
      } else {
        toast.error(data.message || "Failed to update profile");
        return { success: false, message: data.message };
      }
    } catch (error) {
      const msg = error.response?.data?.message || error.message || "Error updating name";
      toast.error(msg);
      return { success: false, message: msg };
    }
  };

  const clearAllUserChats = async () => {
    try {
      if (!token) return { success: false };
      const { data } = await axios.post(
        "/api/chat/clear-all",
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (data.success) {
        setChats([]);
        setSelectedChat(null);
        toast.success(data.message || "All chats cleared");
        await createNewChat();
        return { success: true };
      } else {
        toast.error(data.message || "Failed to clear chats");
        return { success: false };
      }
    } catch (error) {
      toast.error(error.message || "Error clearing chats");
      return { success: false };
    }
  };

  const fetchUser = async (userToken) => {
    const activeToken = userToken || token || localStorage.getItem("token");
    if (!activeToken) {
      setUser(null);
      setLoadingUser(false);
      return;
    }
    if (fetchingTokenRef.current === activeToken) {
      return;
    }
    fetchingTokenRef.current = activeToken;
    let waking = false;
    const detectTimer = setTimeout(() => {
      if (isMountedRef.current) {
        setIsWakingServer(true);
      }
    }, WAKE_UP_DETECT_DELAY_MS);
    try {
      const { data } = await axios.post(
        "/api/user/data",
        {},
        {
          headers: { Authorization: `Bearer ${activeToken}` },
          timeout: WAKE_UP_TIMEOUT_MS,
        },
      );
      clearTimeout(detectTimer);
      setIsWakingServer(false);
      if (data.success) {
        setUser(data.user);
      } else {
        toast.error(data.message);
        localStorage.removeItem("token");
        setToken(null);
        setUser(null);
      }
    } catch (error) {
      clearTimeout(detectTimer);
      if (isWakeUpError(error)) {
        const wakePromise = wakeUpServer({ showLoadingImmediately: true });
        if (wakeUpPromiseRef.current) {
          waking = true;
          wakePromise.finally(() => {
            if (isMountedRef.current) setLoadingUser(false);
          });
          return;
        }
        setIsWakingServer(false);
        return;
      }
      setIsWakingServer(false);
      toast.error(
        error.response?.status === 429
          ? "Too many requests. Please wait a moment and try again."
          : error.response?.data?.message || error.message
      );
      if (error.response?.status === 401) {
        localStorage.removeItem("token");
        setToken(null);
        setUser(null);
      }
    } finally {
      clearTimeout(detectTimer);
      if (fetchingTokenRef.current === activeToken) {
        fetchingTokenRef.current = null;
      }
      if (!waking) {
        setLoadingUser(false);
      }
    }
  };

  const createNewChat = async () => {
    try {
      if (!token) return toast("Login to create a new Chat");
      navigate("/");
      const { data } = await axios.get("/api/chat/create", {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!data.success) {
        return toast.error(data.message);
      }
      await fetchUserChats(false, true);
    } catch (error) {
      toast.error(error.message);
    }
  };

  const fetchUserChats = async (autoCreate = true, selectFirst = false) => {
    try {
      if (!token) return;
      const { data } = await axios.get("/api/chat/get", {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (data.success) {
        setChats(data.chats);

        if (data.chats.length === 0) {
          if (autoCreate) {
            await createNewChat();
          }
        } else {
          setSelectedChat((prev) => {
            if (selectFirst || !prev) return data.chats[0];
            const current = data.chats.find((c) => c._id === prev._id);
            return current || data.chats[0];
          });
        }
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      toast.error(error.message);
    }
  };

  useEffect(() => {
    if (theme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
    localStorage.setItem("theme", theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem("nexa_auto_scroll", String(autoScroll));
  }, [autoScroll]);

  useEffect(() => {
    localStorage.setItem("nexa_send_with_enter", String(sendWithEnter));
  }, [sendWithEnter]);

  useEffect(() => {
    if (user?._id) {
      fetchUserChats();
    } else {
      setChats([]);
      setSelectedChat(null);
    }
  }, [user?._id]);

  const wakeUpServer = useCallback(({ showLoadingImmediately = true, force = false } = {}) => {
    if (wakeUpPromiseRef.current) {
      if (showLoadingImmediately && isMountedRef.current) {
        setIsWakingServer(true);
      }
      return wakeUpPromiseRef.current;
    }

    if (!serverUrl) {
      setServerError("Server URL is not configured. Please check deployment settings.");
      setIsWakingServer(false);
      return Promise.resolve(false);
    }

    const sinceLastFailure = Date.now() - lastWakeUpFailureRef.current;
    if (!force && lastWakeUpFailureRef.current > 0 && sinceLastFailure < WAKE_UP_COOLDOWN_MS) {
      return Promise.resolve(false);
    }

    setServerError(null);
    let detectTimer = null;
    if (showLoadingImmediately) {
      setIsWakingServer(true);
    } else {
      detectTimer = setTimeout(() => {
        if (isMountedRef.current) {
          setIsWakingServer(true);
        }
      }, WAKE_UP_DETECT_DELAY_MS);
    }

    const promise = (async () => {
      try {
        for (let attempt = 1; attempt <= WAKE_UP_MAX_ATTEMPTS; attempt++) {
          if (!isMountedRef.current) return false;

          if (typeof navigator !== "undefined" && !navigator.onLine) {
            clearTimeout(detectTimer);
            lastWakeUpFailureRef.current = Date.now();
            setServerError("No internet connection. Please check your network and try again.");
            setIsWakingServer(false);
            return false;
          }

          try {
            await axios.get("/", { timeout: WAKE_UP_TIMEOUT_MS });
            clearTimeout(detectTimer);
            if (!isMountedRef.current) return false;
            lastWakeUpFailureRef.current = 0;
            setServerError(null);
            setIsWakingServer(false);
            return true;
          } catch (error) {
            clearTimeout(detectTimer);
            if (!isMountedRef.current) return false;

            if (!isWakeUpError(error) || (!isTimeoutError(error) && attempt === WAKE_UP_MAX_ATTEMPTS)) {
              lastWakeUpFailureRef.current = Date.now();
              setServerError(getServerErrorMessage(error));
              setIsWakingServer(false);
              return false;
            }

            setIsWakingServer(true);
            const delay =
              WAKE_UP_RETRY_DELAYS_MS[attempt - 1] ??
              WAKE_UP_RETRY_DELAYS_MS[WAKE_UP_RETRY_DELAYS_MS.length - 1];
            await new Promise((resolve) => setTimeout(resolve, delay));
            if (isTimeoutError(error) && attempt === WAKE_UP_MAX_ATTEMPTS) {
              attempt -= 1;
            }
          }
        }
        return false;
      } finally {
        clearTimeout(detectTimer);
        wakeUpPromiseRef.current = null;
      }
    })();

    wakeUpPromiseRef.current = promise;
    return promise;
  }, []);

  useEffect(() => {
    if (!localStorage.getItem("token")) {
      wakeUpServer({ showLoadingImmediately: false });
    }
  }, [wakeUpServer]);

  useEffect(() => {
    if (isWakingServer || serverError) return;
    if (token) {
      if (!user) {
        fetchUser(token);
      }
    } else {
      setUser(null);
      setLoadingUser(false);
    }
  }, [token, isWakingServer, serverError]);

  const value = {
    navigate,
    user,
    setUser,
    fetchUser,
    chats,
    setChats,
    selectedChat,
    setSelectedChat,
    theme,
    setTheme,
    createNewChat,
    loadingUser,
    setLoadingUser,
    isAuthenticating,
    setIsAuthenticating,
    isWakingServer,
    serverError,
    wakeUpServer,
    isWakeUpError,
    fetchUserChats,
    token,
    setToken,
    axios,
    logout,
    updateUserName,
    clearAllUserChats,
    isSettingsOpen,
    setIsSettingsOpen,
    activeSettingsTab,
    setActiveSettingsTab,
    autoScroll,
    setAutoScroll,
    sendWithEnter,
    setSendWithEnter,
  };
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export const useAppContext = () => useContext(AppContext);

