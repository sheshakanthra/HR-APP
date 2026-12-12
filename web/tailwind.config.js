/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Petrol glass: bg is the frame, surface is the stage, -2 and -3 sit above it.
        bg: "#04141B",
        surface: "#0A212B",
        "surface-2": "#102E3A",
        "surface-3": "#163B49",
        // Hairlines between content. Controls use border-strong (3:1 or better).
        border: "#1B4352",
        "border-strong": "#4A8299",
        fg: "#EDF6F4",
        "fg-soft": "#BFD6DA",
        muted: "#8FB4BE",
        // The two accents carry meaning, so use them only for it.
        accent: "#C6F2A8", // sage leaf: active, approved, you
        "accent-hover": "#D8F9C1",
        "accent-ink": "#10260F", // text on accent
        "accent-2": "#FFB27C", // ember: waiting on a person's decision
        danger: "#FFA1A1",
        "danger-ink": "#2A0B0E", // text on danger
      },
      fontFamily: {
        sans: ['"Instrument Sans"', "system-ui", "sans-serif"],
        display: [
          ["Anybody", '"Instrument Sans"', "system-ui", "sans-serif"],
          { fontVariationSettings: '"wdth" 116' },
        ],
      },
      borderRadius: {
        control: "0.6875rem",
        panel: "1.125rem",
        stage: "1.5rem",
      },
      boxShadow: {
        stage: "inset 0 1px 0 rgb(255 255 255 / 0.07)",
        pop: "inset 0 1px 0 rgb(255 255 255 / 0.09), 0 28px 64px -24px rgb(0 0 0 / 0.75)",
      },
      transitionTimingFunction: {
        glide: "cubic-bezier(0.2, 0.8, 0.2, 1)",
      },
      keyframes: {
        "fade-in": { from: { opacity: "0" } },
        "pop-in": { from: { opacity: "0", transform: "translateY(8px) scale(0.98)" } },
        "sheet-in": { from: { transform: "translateY(100%)" } },
        // A trace is drawn from the person up to the top of the line.
        trace: { from: { strokeDashoffset: "-1" }, to: { strokeDashoffset: "0" } },
        "trace-run": { from: { strokeDashoffset: "1" }, to: { strokeDashoffset: "-1" } },
      },
      animation: {
        "fade-in": "fade-in 200ms ease-out backwards",
        "pop-in": "pop-in 200ms cubic-bezier(0.2, 0.8, 0.2, 1) backwards",
        "sheet-in": "sheet-in 280ms cubic-bezier(0.2, 0.8, 0.2, 1) backwards",
        trace: "trace 180ms ease-out backwards",
        "trace-run": "trace-run 1.4s cubic-bezier(0.5, 0, 0.5, 1) infinite",
      },
    },
  },
  plugins: [
    // Controls are 44px for fingers. `fine:` tightens them where there is a mouse.
    ({ addVariant }) => addVariant("fine", "@media (pointer: fine)"),
    // A phone held sideways: height is what's scarce.
    ({ addVariant }) => addVariant("short", "@media (max-height: 480px)"),
  ],
};
