import { useEffect, useState } from "react";
import Sidebar from "./components/Sidebar";
import { Route, Routes, useLocation } from "react-router-dom";
import ChatBox from "./components/ChatBox";
import MediaLibrary from "./pages/MediaLibrary";
import { FiMenu, FiSidebar } from "react-icons/fi";
import './assets/prism.css'
import Loading from "./pages/Loading";
import { useAppContext } from "./context/AppContext";
import Login from "./pages/Login";
import { Toaster } from 'react-hot-toast'
import Settings from "./components/Settings";

const App = () => {
  const { user, token, loadingUser, isAuthenticating } = useAppContext();
  const location = useLocation();

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(
    () => localStorage.getItem("nexa_sidebar_open") !== "false"
  );

  useEffect(() => {
    localStorage.setItem("nexa_sidebar_open", String(isSidebarOpen));
  }, [isSidebarOpen]);

  if (location.pathname === "/loading" || (token && loadingUser)) {
    return <Loading />;
  }
  return (
    <>
      <Toaster
        containerStyle={{
          top: "max(0.75rem, env(safe-area-inset-top))",
        }}
      />
      {isAuthenticating && (
        <div className="fixed inset-0 z-50">
          <Loading />
        </div>
      )}
      <Settings />
      {user && !isMenuOpen && (
        <button
          onClick={() => setIsMenuOpen(true)}
          className="fixed top-[max(0.75rem,env(safe-area-inset-top))] left-[max(0.75rem,env(safe-area-inset-left))] p-2 rounded-xl md:hidden text-gray-700 dark:text-white bg-white/80 dark:bg-[#18161b]/80 backdrop-blur-md border border-gray-200/70 dark:border-white/10 shadow-xs hover:bg-white dark:hover:bg-white/15 transition-colors z-30 cursor-pointer touch-manipulation"
          aria-label="Open menu"
        >
          <FiMenu size={22} />
        </button>
      )}
      {user && !isSidebarOpen && (
        <button
          onClick={() => setIsSidebarOpen(true)}
          className="hidden md:inline-flex fixed top-4 left-4 p-2 rounded-xl text-gray-700 dark:text-white bg-white/80 dark:bg-[#18161b]/80 backdrop-blur-md border border-gray-200/70 dark:border-white/10 shadow-xs hover:bg-white dark:hover:bg-white/15 transition-colors z-30 cursor-pointer"
          aria-label="Show sidebar"
          title="Show sidebar"
        >
          <FiSidebar size={19} />
        </button>
      )}

      {user ? (
        <div className="dark:bg-linear-to-b from-[#242124] to-[#000000] dark:text-white overflow-x-hidden">
          <div className="flex h-dvh w-full overflow-hidden">
            <Sidebar
              isMenuOpen={isMenuOpen}
              setIsMenuOpen={setIsMenuOpen}
              isSidebarOpen={isSidebarOpen}
              setIsSidebarOpen={setIsSidebarOpen}
            />
            <Routes>
              <Route path="/" element={<ChatBox />} />
              <Route
                path="/media"
                element={<MediaLibrary isSidebarOpen={isSidebarOpen} />}
              />
            </Routes>
          </div>
        </div>
      ) : (
        <div className="bg-linear-to-b from-[#242124] to-[#000000] flex items-center justify-center min-h-dvh w-full overflow-y-auto px-3 sm:px-4 py-4 sm:py-6">
          <Login />
        </div>
      )}
    </>
  );
};

export default App;

