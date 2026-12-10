export default function AmbientBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[oklch(98.5%_0.008_85)]"
    >
      {/* Light mode aurora layer */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: [
            "radial-gradient(75vmax 75vmax at 8% 4%, oklch(72% 0.17 295 / 0.72), transparent 68%)",
            "radial-gradient(68vmax 68vmax at 96% 24%, oklch(79% 0.17 350 / 0.66), transparent 68%)",
            "radial-gradient(82vmax 56vmax at 18% 54%, oklch(70% 0.17 262 / 0.48), transparent 70%)",
            "radial-gradient(72vmax 72vmax at 42% 96%, oklch(88% 0.15 88 / 0.78), transparent 68%)",
            "radial-gradient(64vmax 64vmax at 94% 96%, oklch(71% 0.21 25 / 0.52), transparent 70%)",
          ].join(", "),
        }}
      />

      {/* Twilight dark mode aurora layer (single GPU opacity composite) */}
      <div
        className="absolute inset-0 bg-[oklch(19.5%_0.032_278)] opacity-0 transition-opacity duration-200 ease-out dark:opacity-100"
        style={{
          backgroundImage: [
            "radial-gradient(78vmax 78vmax at 10% 6%, oklch(52% 0.17 292 / 0.62), transparent 70%)",
            "radial-gradient(70vmax 70vmax at 94% 24%, oklch(56% 0.16 346 / 0.52), transparent 70%)",
            "radial-gradient(84vmax 58vmax at 18% 54%, oklch(50% 0.16 260 / 0.52), transparent 72%)",
            "radial-gradient(74vmax 74vmax at 42% 95%, oklch(64% 0.14 78 / 0.52), transparent 70%)",
            "radial-gradient(66vmax 66vmax at 92% 95%, oklch(56% 0.16 26 / 0.45), transparent 72%)",
          ].join(", "),
        }}
      />

      <div className="absolute inset-x-0 top-0 h-[40vh] bg-gradient-to-b from-background/65 via-background/20 to-transparent dark:from-background/50 dark:via-background/15" />
    </div>
  );
}
