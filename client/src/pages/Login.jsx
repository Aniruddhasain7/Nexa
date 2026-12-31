import { useState } from "react";
import { useAppContext } from "../context/AppContext";
import toast from "react-hot-toast";
import { FaEnvelope, FaLock, FaUser } from "react-icons/fa";
import { FaRegEye, FaRegEyeSlash } from "react-icons/fa6";
import { FiAlertCircle } from "react-icons/fi";
import { signInWithPopup } from "firebase/auth";
import { auth, provider } from "../config/firebase";
import logo_full from "../assets/logo_full.png";

const Input = ({
  id,
  label,
  value,
  onChange,
  placeholder,
  icon: Icon,
  type,
  autoComplete,
  hint,
  required = false,
  disabled = false,
}) => {
  const [showPassword, setShowPassword] = useState(false);

  const toggleShowPassword = () => {
    setShowPassword((prev) => !prev);
  };

  return (
    <div className="w-full flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2 px-1">
        <label htmlFor={id} className="text-xs font-medium text-gray-300">
          {label}
        </label>
        {hint && (
          <span className="text-[10.5px] sm:text-[11px] text-gray-500 whitespace-nowrap">
            {hint}
          </span>
        )}
      </div>
      <div className="input-box flex items-center gap-2.5 border border-white/15 bg-white/5 rounded-full h-[42px] px-4 focus-within:border-[#00E5FF] focus-within:ring-2 focus-within:ring-[#00E5FF]/30 transition-all">
        {Icon && <Icon className="text-gray-400 shrink-0" size={14} />}
        <input
          id={id}
          type={
            type === "password" ? (showPassword ? "text" : "password") : type
          }
          placeholder={placeholder}
          autoComplete={autoComplete}
          className="w-full bg-transparent outline-none text-base sm:text-sm text-white placeholder-gray-500 disabled:opacity-60"
          value={value}
          onChange={onChange}
          required={required}
          disabled={disabled}
        />

        {type === "password" && (
          <button
            type="button"
            onClick={toggleShowPassword}
            aria-label={showPassword ? "Hide password" : "Show password"}
            className="text-gray-400 hover:text-[#00E5FF] transition-colors cursor-pointer shrink-0 flex items-center justify-center p-1 -mr-1 touch-manipulation"
          >
            {showPassword ? (
              <FaRegEye size={17} className="text-[#00E5FF]" />
            ) : (
              <FaRegEyeSlash size={17} />
            )}
          </button>
        )}
      </div>
    </div>
  );
};

const Login = () => {
  const [state, setState] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const {
    axios,
    setToken,
    setUser,
    fetchUser,
    isAuthenticating,
    setIsAuthenticating,
    navigate,
  } = useAppContext();

  const isLogin = state === "login";

  const switchMode = (nextMode) => {
    if (isAuthenticating || nextMode === state) return;
    setState(nextMode);
    setErrorMessage("");
  };

  const authenticate = async (url, payload, successMessage) => {
    try {
      const { data } = await axios.post(url, payload);
      if (data.success) {
        setErrorMessage("");
        localStorage.setItem("token", data.token);
        if (data.user) {
          setUser(data.user);
          setToken(data.token);
        } else {
          setToken(data.token);
          await fetchUser(data.token);
        }
        toast.success(successMessage);
        navigate("/", { replace: true });
      } else {
        const message = data.message || "Authentication failed. Please try again.";
        setErrorMessage(message);
        toast.error(message);
      }
    } catch (err) {
      let message = "Authentication failed. Please try again.";
      if (err.response?.data?.message) {
        message = err.response.data.message;
      } else if (!navigator.onLine) {
        message = "No internet connection. Please check your network and try again.";
      } else if (err.message) {
        message = err.message;
      }
      setErrorMessage(message);
      toast.error(message);
    }
  };

  const handleGoogleAuth = async () => {
    if (isAuthenticating) return;
    setErrorMessage("");

    try {
      setIsAuthenticating(true);
      const result = await signInWithPopup(auth, provider);
      const { displayName, email: googleEmail, uid: googleId } = result.user;
      await authenticate(
        "/api/user/google",
        { name: displayName, email: googleEmail, googleId },
        "Logged in with Google successfully!"
      );
    } catch (error) {
      if (
        error.code === "auth/popup-closed-by-user" ||
        error.code === "auth/cancelled-popup-request"
      ) {
        return;
      }
      const message = error.message || "Google log in failed. Please try again.";
      setErrorMessage(message);
      toast.error(message);
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isAuthenticating) return;
    setErrorMessage("");

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    if (!isLogin && !trimmedName) {
      setErrorMessage("Please enter your name.");
      return;
    }

    if (!trimmedEmail) {
      setErrorMessage("Please enter your email address.");
      return;
    }

    if (!isLogin && password.length < 6) {
      setErrorMessage("Password must be at least 6 characters long.");
      return;
    }

    const url = isLogin ? "/api/user/login" : "/api/user/register";
    const payload = isLogin
      ? { email: trimmedEmail, password }
      : { name: trimmedName, email: trimmedEmail, password };
    const successMessage = isLogin
      ? "Logged in successfully!"
      : "Account created successfully!";

    try {
      setIsAuthenticating(true);
      await authenticate(url, payload, successMessage);
    } finally {
      setIsAuthenticating(false);
    }
  };

  const isExistingUserError =
    !isLogin && errorMessage.toLowerCase().includes("already exists");

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-4 sm:gap-5 m-auto items-center p-5 py-6 sm:p-8 w-full max-w-[29rem]
      text-gray-300 rounded-2xl shadow-2xl border border-white/10
      bg-white/5 backdrop-blur-xl"
    >
      <div className="flex flex-col items-center gap-1.5 sm:gap-2 text-center w-full">
        <img src={logo_full} alt="Nexa" className="h-8 sm:h-9 object-contain mb-0.5 sm:mb-1" />
        <h1 className="text-xl sm:text-2xl font-semibold text-white">
          {isLogin ? "Welcome back" : "Create your account"}
        </h1>
        <p className="text-xs sm:text-sm text-gray-400">
          {isLogin
            ? "Log in to continue to Nexa"
            : "Start chatting and creating with Nexa"}
        </p>
      </div>

      {/* Clear mode switcher tabs */}
      <div
        role="tablist"
        aria-label="Authentication mode"
        className="grid grid-cols-2 w-full h-[42px] p-1 rounded-full bg-black/30 border border-white/10"
      >
        <button
          type="button"
          role="tab"
          aria-selected={isLogin}
          onClick={() => switchMode("login")}
          disabled={isAuthenticating}
          className={`h-full flex items-center justify-center text-sm font-medium rounded-full transition-all cursor-pointer touch-manipulation disabled:cursor-not-allowed ${
            isLogin
              ? "bg-linear-to-r from-[#00E5FF] to-[#0096FF] text-white shadow-sm"
              : "text-gray-400 hover:text-white"
          }`}
        >
          Log In
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={!isLogin}
          onClick={() => switchMode("register")}
          disabled={isAuthenticating}
          className={`h-full flex items-center justify-center text-sm font-medium rounded-full transition-all cursor-pointer touch-manipulation disabled:cursor-not-allowed ${
            !isLogin
              ? "bg-linear-to-r from-[#00E5FF] to-[#0096FF] text-white shadow-sm"
              : "text-gray-400 hover:text-white"
          }`}
        >
          Sign Up
        </button>
      </div>

      {/* Email/password form first */}
      {errorMessage && (
        <div
          role="alert"
          className="w-full flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-200 text-xs leading-relaxed"
        >
          <FiAlertCircle className="shrink-0 mt-0.5 text-red-400" size={15} />
          <div className="flex-1">
            <p>{errorMessage}</p>
            {isExistingUserError && (
              <button
                type="button"
                onClick={() => switchMode("login")}
                className="mt-1 underline text-[#00E5FF] hover:opacity-90 cursor-pointer font-medium"
              >
                Switch to Log In instead
              </button>
            )}
          </div>
        </div>
      )}

      <div className="w-full flex flex-col gap-3 sm:gap-3.5">
        {!isLogin && (
          <Input
            id="auth-name"
            label="Full Name"
            onChange={(e) => {
              setName(e.target.value);
              if (errorMessage) setErrorMessage("");
            }}
            value={name}
            placeholder="e.g. Alex Johnson"
            type="text"
            autoComplete="name"
            icon={FaUser}
            disabled={isAuthenticating}
            required
          />
        )}

        <Input
          id="auth-email"
          label="Email Address"
          onChange={(e) => {
            setEmail(e.target.value);
            if (errorMessage) setErrorMessage("");
          }}
          value={email}
          placeholder="you@example.com"
          type="email"
          autoComplete="email"
          icon={FaEnvelope}
          disabled={isAuthenticating}
          required
        />

        <Input
          id="auth-password"
          label="Password"
          hint={!isLogin ? "At least 6 characters" : undefined}
          onChange={(e) => {
            setPassword(e.target.value);
            if (errorMessage) setErrorMessage("");
          }}
          value={password}
          placeholder={isLogin ? "Enter your password" : "Create a password"}
          type="password"
          autoComplete={isLogin ? "current-password" : "new-password"}
          icon={FaLock}
          disabled={isAuthenticating}
          required
        />
      </div>

      <button
        type="submit"
        disabled={isAuthenticating}
        className="bg-linear-to-r from-[#00E5FF] to-[#0096FF] hover:opacity-90 active:scale-[0.99] transition-all
        text-white font-medium w-full h-[42px] flex items-center justify-center rounded-full cursor-pointer touch-manipulation disabled:opacity-70 disabled:cursor-not-allowed shadow-md"
      >
        {isAuthenticating
          ? isLogin
            ? "Logging in..."
            : "Creating account..."
          : isLogin
            ? "Log In"
            : "Create Account"}
      </button>

      <div className="flex items-center w-full gap-3">
        <div className="flex-1 h-px bg-white/10"></div>
        <p className="text-[11px] text-gray-500 uppercase tracking-wider font-medium whitespace-nowrap">
          or
        </p>
        <div className="flex-1 h-px bg-white/10"></div>
      </div>

      {/* Secondary Google auth option */}
      <button
        type="button"
        disabled={isAuthenticating}
        onClick={handleGoogleAuth}
        className="w-full h-[42px] rounded-full border border-white/15 bg-white/5
        hover:bg-white/10 transition-all flex items-center justify-center gap-3 cursor-pointer touch-manipulation
        disabled:opacity-60 disabled:cursor-not-allowed active:scale-[0.98] group"
      >
        <img
          src="https://raw.githubusercontent.com/prebuiltui/prebuiltui/main/assets/login/googleFavicon.png"
          alt="Google"
          className="w-4 h-4 group-hover:scale-110 transition-transform"
        />
        <span className="text-sm font-medium text-gray-100">
          Continue with Google
        </span>
      </button>

      <p className="text-sm text-gray-400 text-center">
        {isLogin ? "New to Nexa? " : "Already have an account? "}
        <button
          type="button"
          onClick={() => switchMode(isLogin ? "register" : "login")}
          disabled={isAuthenticating}
          className="text-[#00E5FF] hover:underline font-medium cursor-pointer disabled:opacity-60"
        >
          {isLogin ? "Create an account" : "Log in"}
        </button>
      </p>
    </form>
  );
};

export default Login;
