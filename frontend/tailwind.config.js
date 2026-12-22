// Tailwind styles only the tool page. The front page has its own CSS, so the global reset is off.
export default {
  content: ["./src/tool/**/*.{ts,tsx}"],
  corePlugins: { preflight: false },
  theme: {
    extend: {
      fontFamily: {
        sans: ["Arial", "sans-serif"], // only the resume preview
        display: ['"Instrument Serif"', "Georgia", "serif"],
      },
      fontSize: {
        "2xs": ["13px", "1.4"],
        xs: ["14.5px", "1.45"],
        sm: ["16px", "1.5"],
        base: ["21px", "1.25"],
        lg: ["23px", "1.25"],
        xl: ["27px", "1.2"],
        "2xl": ["34px", "1.15"],
        "3xl": ["42px", "1.1"],
      },
      // The same paper, ink and gold-brown as the front page.
      colors: {
        paper: "#ece7dc",
        sheet: "#faf6ee",
        line: "#cfc6b5",
        ink: "#2b2721",
        soft: "#4d473d",
        muted: "#5f584d",
        gold: "#8a6116",
        earth: "#7d4f27",
        good: "#4b6b2f",
        warn: "#a34400",
        bad: "#8f1f1f",
      },
      keyframes: { fadeInUp: { "0%": { opacity: "0", transform: "translateY(8px)" }, "100%": { opacity: "1", transform: "none" } } },
      animation: { "fade-in-up": "fadeInUp 0.28s ease-out" },
    },
  },
};
