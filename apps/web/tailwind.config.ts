import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx}", "./components/**/*.{js,ts,jsx,tsx}"],
  theme: { extend: { colors: { ink: "#17231f", moss: "#315c4b", mint: "#e8f1eb", paper: "#f7f8f4" }, boxShadow: { soft: "0 18px 50px rgba(24,45,35,.08)" } } },
  plugins: []
};
export default config;
