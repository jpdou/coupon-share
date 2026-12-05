import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: "#3f8f2f",
          dark: "#2c6a20",
          deep: "#14351a",
          soft: "#eef7e8",
        },
        accent: "#e85d04",
        ink: "#1c211a",
        body: "#414a3c",
        muted: "#6c7566",
        line: "#e2e7dc",
        "bg-alt": "#f5f8f1",
      },
      fontFamily: {
        sans: [
          "Inter",
          "Segoe UI",
          "-apple-system",
          "BlinkMacSystemFont",
          "Roboto",
          "Helvetica",
          "Arial",
          "sans-serif",
        ],
        mono: ["ui-monospace", "SFMono-Regular", "Consolas", "monospace"],
      },
      boxShadow: {
        card: "0 2px 10px rgba(22, 50, 16, 0.05)",
        lift: "0 14px 30px rgba(24, 52, 16, 0.1)",
        header: "0 2px 14px rgba(25, 45, 20, 0.035)",
      },
      maxWidth: {
        page: "1180px",
        narrow: "960px",
      },
      keyframes: {
        float: {
          "0%, 100%": { translate: "0 0" },
          "50%": { translate: "0 -11px" },
        },
      },
      animation: {
        float: "float 7s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
