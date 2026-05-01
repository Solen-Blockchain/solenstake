/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Match solenweb's palette for cross-product consistency.
        bg: {
          DEFAULT: "#11141b",
          card: "#1a1e27",
          section: "#161a22",
        },
        ink: {
          DEFAULT: "#ecedf2",
          dim: "#a4a9b8",
          mute: "#6b7180",
        },
        solen: {
          50:  "#fff8eb",
          100: "#ffeac6",
          200: "#ffd080",
          300: "#ffbf52",
          400: "#f9b133",
          500: "#f5a623", // primary
          600: "#dd8e15",
          700: "#c47d10",
          800: "#9a610b",
          900: "#704608",
        },
        cool: "#4dd4e0",
        violet: "#a855f7",
      },
    },
  },
  plugins: [],
};
