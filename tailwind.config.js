/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: { ink: "#17191C", surface: "#F5F6F8", line: "#E8EAED", muted: "#747B84", brand: { DEFAULT: "#16A36A", dark: "#118a59" } },
      boxShadow: { glass: "0 8px 30px rgba(20,22,26,0.06)" },
      fontFamily: { sans: ["Inter", "system-ui", "sans-serif"] },
    },
  },
  plugins: [],
};
