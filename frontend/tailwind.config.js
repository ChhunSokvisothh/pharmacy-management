import forms from "@tailwindcss/forms";

/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#203032",
        muted: "#6c7b7c",
        line: "#e1eae8",
        canvas: "#f5f9f8",
        brand: {
          50: "#eaf7f6",
          100: "#d2eeec",
          600: "#168f91",
          700: "#117b7e",
          800: "#0d6265"
        }
      },
      fontFamily: {
        sans: ["Inter", "Noto Sans Khmer", "system-ui", "sans-serif"]
      }
    }
  },
  plugins: [forms]
};
