/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        solen: {
          50: "#fdf4ff",
          100: "#fae8ff",
          400: "#c026d3",
          500: "#a21caf",
          600: "#86198f",
          900: "#4a044e",
        },
      },
    },
  },
  plugins: [],
};
