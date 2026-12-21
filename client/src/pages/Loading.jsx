import React from "react";
import logo from "../assets/logo.png";

const Loading = ({ error = null, onRetry }) => {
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
                  onClick={onRetry}
                  className="mt-2 px-5 py-2 rounded-full text-xs font-medium text-white bg-linear-to-r from-[#00E5FF] to-[#0096FF] hover:opacity-90 transition-all cursor-pointer"
                >
                  Retry
                </button>
              )}
            </>
          ) : (
            <div className="w-20 h-[1.5px] bg-white/10 rounded-full overflow-hidden relative">
              <div className="absolute inset-0 w-1/2 bg-gradient-to-r from-transparent via-[#00E5FF] to-transparent rounded-full animate-shimmer" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Loading;
