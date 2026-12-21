import React, { useState, useEffect } from "react";
import logo from "../assets/logo.png";

const Loading = ({ isWakingServer = false, error = null, onRetry }) => {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (error) return;
    const interval = setInterval(() => {
      setElapsed((prev) => prev + 1);
    }, 1000);

    return () => clearInterval(interval);
  }, [isWakingServer, error]);

  const getStatusMessage = () => {
    if (isWakingServer && elapsed >= 8) {
      return "Server is waking up, please wait...";
    }
    if (elapsed >= 3) {
      return "Connecting to server...";
    }
    return null;
  };

  const statusMessage = getStatusMessage();

  return (
    <div className="bg-gradient-to-b from-[#242124] to-[#000000] flex flex-col items-center justify-center min-h-dvh w-full px-4 text-white select-none">
      <div className="flex flex-col items-center gap-6">
        <div className="relative flex items-center justify-center w-20 h-20">
          <div
            className={`absolute inset-0 rounded-full border ${
              error
                ? "border-red-500/40"
                : "border-white/10 border-t-[#00E5FF] animate-spin"
            }`}
          />
          <img src={logo} alt="Nexa Logo" className="w-9 h-9 object-contain" />
        </div>

        <div className="flex flex-col items-center gap-3 max-w-xs text-center">
          <h1 className="text-sm tracking-[0.45em] text-white/90 font-light">
            Nexa
          </h1>

          {error ? (
            <>
              <p className="text-xs text-red-400 font-light leading-relaxed mt-1">
                {error}
              </p>
              {onRetry && (
                <button
                  type="button"
                  onClick={() => {
                    setElapsed(0);
                    onRetry();
                  }}
                  className="mt-2 px-5 py-2 rounded-full text-xs font-medium text-white bg-linear-to-r from-[#00E5FF] to-[#0096FF] hover:opacity-90 transition-all cursor-pointer"
                >
                  Retry
                </button>
              )}
            </>
          ) : (
            <>
              <div className="w-20 h-[1.5px] bg-white/10 rounded-full overflow-hidden relative">
                <div className="absolute inset-0 w-1/2 bg-gradient-to-r from-transparent via-[#00E5FF] to-transparent rounded-full animate-shimmer" />
              </div>

              {statusMessage && (
                <p className="text-xs text-gray-300 font-light tracking-wide mt-2">
                  {statusMessage}
                </p>
              )}
              {isWakingServer && elapsed >= 18 && (
                <p className="text-[11px] text-gray-500 font-light leading-relaxed">
                  This can take up to 30–60 seconds after inactivity.
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default Loading;
