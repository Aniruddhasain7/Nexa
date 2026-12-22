import React from "react";
import Sidebar from "./components/Sidebar";
import { Route, Routes, useLocation } from "react-router-dom";
import ChatBox from "./components/ChatBox";
import MediaLibrary from "./pages/MediaLibrary";
import { useState } from "react";
import { FiMenu } from "react-icons/fi";
import './assets/prism.css'
import Loading from "./pages/Loading";
import { useAppContext } from "./context/AppContext";
import Login from "./pages/Login";
import { Toaster } from 'react-hot-toast'
import Settings from "./components/Settings";

const App = () => {
  const { user, token, loadingUser, isAuthenticating, isWakingServer, serverError, wakeUpServer } = useAppContext();

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const { pathname } = useLocation();
  if (
    pathname === '/loading' ||
    (token && (isWakingServer || serverError))
  ) {
    return (
      <>
        <Toaster />
        <Loading
          error={token ? serverError : null}
          onRetry={wakeUpServer}
        />
      </>
    );
  }
  if (token && loadingUser) {
    return <div className="bg-linear-to-b from-[#242124] to-[#000000] min-h-dvh w-full" />;
  }
  return (
    <>
      <Toaster />
      {isAuthenticating && (
        <div className="fixed inset-0 z-50">
          <Loading />
        </div>
      )}
      <Settings />
      {user && !isMenuOpen && (
        <button
          onClick={() => setIsMenuOpen(true)}
          className="fixed top-3 left-3 p-2 rounded-xl md:hidden text-gray-700 dark:text-white bg-white/80 dark:bg-[#18161b]/80 backdrop-blur-md border border-gray-200/70 dark:border-white/10 shadow-xs hover:bg-white dark:hover:bg-white/15 transition-colors z-30 cursor-pointer"
          aria-label="Open menu"
        >
          <FiMenu size={22} />
        </button>
      )}

      {user ? (
        <div className="dark:bg-linear-to-b from-[#242124] to-[#000000] dark:text-white overflow-x-hidden">
          <div className="flex h-dvh w-full overflow-hidden">
            <Sidebar isMenuOpen={isMenuOpen} setIsMenuOpen={setIsMenuOpen} />
            <Routes>
              <Route path="/" element={<ChatBox />} />
              <Route path="/media" element={<MediaLibrary />} />
            </Routes>
          </div>
        </div>
      ) : (
        <div className="bg-linear-to-b from-[#242124] to-[#000000] flex items-center justify-center min-h-dvh w-full px-4 py-6">
          <Login />
        </div>
      )}
    </>
  );
};

export default App;

