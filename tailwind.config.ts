import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}"
  ],
  theme: {
    extend: {
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))"
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))"
        },
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))"
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))"
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))"
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))"
        },
        risk: {
          safe: "#22c55e",
          moderate: "#eab308",
          high: "#f97316",
          critical: "#ef4444"
        }
      },
      boxShadow: {
        "command": "0 16px 50px rgba(0, 0, 0, 0.28)"
      },
      animation: {
        "pulse-critical": "pulseCritical 1.4s ease-in-out infinite",
        "scan": "scan 2.6s linear infinite"
      },
      keyframes: {
        pulseCritical: {
          "0%, 100%": {
            boxShadow: "0 0 0 0 rgba(239, 68, 68, 0.42)",
            opacity: "1"
          },
          "50%": {
            boxShadow: "0 0 0 9px rgba(239, 68, 68, 0)",
            opacity: "0.86"
          }
        },
        scan: {
          "0%": { transform: "translateY(-100%)" },
          "100%": { transform: "translateY(100%)" }
        }
      }
    }
  },
  plugins: []
};

export default config;
