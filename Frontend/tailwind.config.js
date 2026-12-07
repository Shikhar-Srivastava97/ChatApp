/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
        display: ["Plus Jakarta Sans", "Inter", "system-ui", "sans-serif"],
      },
      colors: {
        periwinkle: {
          DEFAULT: "#7E69E8",
          hover: "#6D56DE",
          soft: "rgba(126, 105, 232, 0.14)",
        },
        coral: {
          DEFAULT: "#F5A5A5",
          soft: "rgba(245, 165, 165, 0.14)",
        },
        obsidian: {
          bg: "var(--bg-app)",
          secondary: "var(--bg-secondary)",
          card: "var(--bg-card)",
          elevated: "var(--bg-elevated)",
          border: "var(--border-subtle)",
        },
        ink: {
          primary: "var(--text-primary)",
          secondary: "var(--text-secondary)",
          muted: "var(--text-muted)",
        },
      },
      boxShadow: {
        glow: "0 0 0 1px rgba(126, 105, 232, 0.25), 0 8px 30px rgba(0, 0, 0, 0.35)",
        panel: "0 16px 48px rgba(0, 0, 0, 0.45)",
      },
    },
  },
  plugins: [require("daisyui")],
  daisyui: {
    themes: ["dark"],
    logs: false,
  },
};
