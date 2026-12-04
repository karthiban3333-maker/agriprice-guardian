/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        forest: "#174D35",
        agri: "#238653",
        softgreen: "#E8F3EA",
        offwhite: "#F6F8F5",
        amberharvest: "#E7A83E",
        darktext: "#1D2B24",
      },
      fontFamily: {
        sans: ["Inter", "Noto Sans Tamil", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
