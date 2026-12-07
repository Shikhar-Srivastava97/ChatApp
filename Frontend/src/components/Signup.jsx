import { useState } from "react";
import { useForm } from "react-hook-form";
import axios from "axios";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  User,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  Loader2,
} from "lucide-react";
import toast from "react-hot-toast";
import { useAuth } from "../context/AuthProvider";

function Signup() {
  const [, setAuthUser] = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm();

  const password = watch("password", "");

  const validatePasswordMatch = (value) => {
    return value === password || "Passwords do not match";
  };

  const onSubmit = async (data) => {
    const userInfo = {
      fullname: data.fullname,
      email: data.email,
      password: data.password,
      confirmPassword: data.confirmPassword,
    };
    setSubmitting(true);
    try {
      const response = await axios.post("/api/user/signup", userInfo);
      if (response.data) {
        toast.success("Account created successfully");
      }
      localStorage.setItem("ChatApp", JSON.stringify(response.data));
      setAuthUser(response.data);
    } catch (error) {
      if (error.response) {
        toast.error(error.response.data.error || "Signup failed");
      } else {
        toast.error("Unable to reach server");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#09090D] text-white flex items-center justify-center p-4 relative overflow-hidden">
      <div className="pointer-events-none absolute -top-32 -right-32 w-96 h-96 rounded-full bg-[#7E69E8]/15 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -left-32 w-96 h-96 rounded-full bg-[#F5A5A5]/10 blur-3xl" />

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="w-full max-w-md relative z-10"
      >
        <div className="rounded-3xl bg-[#121218]/90 backdrop-blur-xl border border-[#292934] p-7 md:p-8 shadow-panel">
          {/* Brand Header */}
          <div className="flex items-center gap-3 mb-7">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#7E69E8] to-[#5B45D6] flex items-center justify-center shadow-glow">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                className="w-5 h-5 text-white"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
              </svg>
            </div>
            <div>
              <h1 className="font-display font-bold text-xl tracking-tight text-white">
                Create your account
              </h1>
              <p className="text-xs text-[#71717A]">
                Start real-time conversations on Pulse
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-3.5">
            {/* Fullname */}
            <div className="space-y-1">
              <label className="text-xs font-medium text-[#A1A1AA]">
                Full name
              </label>
              <div className="relative flex items-center">
                <User className="w-4 h-4 text-[#71717A] absolute left-3.5 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Alex Rivera"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#181820] border border-[#292934] text-sm text-white placeholder:text-[#71717A] outline-none focus:border-[#7E69E8] focus:ring-2 focus:ring-[#7E69E8]/20 transition-all"
                  {...register("fullname", {
                    required: "Full name is required",
                  })}
                />
              </div>
              {errors.fullname && (
                <p className="text-xs text-[#F5A5A5] font-medium">
                  {errors.fullname.message}
                </p>
              )}
            </div>

            {/* Email */}
            <div className="space-y-1">
              <label className="text-xs font-medium text-[#A1A1AA]">
                Email address
              </label>
              <div className="relative flex items-center">
                <Mail className="w-4 h-4 text-[#71717A] absolute left-3.5 pointer-events-none" />
                <input
                  type="email"
                  placeholder="you@example.com"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#181820] border border-[#292934] text-sm text-white placeholder:text-[#71717A] outline-none focus:border-[#7E69E8] focus:ring-2 focus:ring-[#7E69E8]/20 transition-all"
                  {...register("email", { required: "Email is required" })}
                />
              </div>
              {errors.email && (
                <p className="text-xs text-[#F5A5A5] font-medium">
                  {errors.email.message}
                </p>
              )}
            </div>

            {/* Password */}
            <div className="space-y-1">
              <label className="text-xs font-medium text-[#A1A1AA]">
                Password
              </label>
              <div className="relative flex items-center">
                <Lock className="w-4 h-4 text-[#71717A] absolute left-3.5 pointer-events-none" />
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Create a password"
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-[#181820] border border-[#292934] text-sm text-white placeholder:text-[#71717A] outline-none focus:border-[#7E69E8] focus:ring-2 focus:ring-[#7E69E8]/20 transition-all"
                  {...register("password", {
                    required: "Password is required",
                  })}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 text-[#71717A] hover:text-white transition-colors"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
              {errors.password && (
                <p className="text-xs text-[#F5A5A5] font-medium">
                  {errors.password.message}
                </p>
              )}
            </div>

            {/* Confirm Password */}
            <div className="space-y-1">
              <label className="text-xs font-medium text-[#A1A1AA]">
                Confirm password
              </label>
              <div className="relative flex items-center">
                <Lock className="w-4 h-4 text-[#71717A] absolute left-3.5 pointer-events-none" />
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Repeat your password"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#181820] border border-[#292934] text-sm text-white placeholder:text-[#71717A] outline-none focus:border-[#7E69E8] focus:ring-2 focus:ring-[#7E69E8]/20 transition-all"
                  {...register("confirmPassword", {
                    required: "Please confirm your password",
                    validate: validatePasswordMatch,
                  })}
                />
              </div>
              {errors.confirmPassword && (
                <p className="text-xs text-[#F5A5A5] font-medium">
                  {errors.confirmPassword.message}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full mt-2 py-2.5 px-4 rounded-xl bg-[#7E69E8] hover:bg-[#6D56DE] text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-glow transition-all active:scale-[0.99] disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Creating account...
                </>
              ) : (
                <>
                  Create account
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-[#A1A1AA]">
            Already have an account?{" "}
            <Link
              to="/login"
              className="text-[#7E69E8] hover:underline font-medium"
            >
              Sign in
            </Link>
          </p>
        </div>
      </motion.div>
    </div>
  );
}

export default Signup;
