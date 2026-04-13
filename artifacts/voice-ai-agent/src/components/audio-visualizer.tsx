import { memo } from "react";

export const AudioVisualizer = memo(function AudioVisualizer({ 
  isActive, 
  isPlaying 
}: { 
  isActive: boolean;
  isPlaying: boolean;
}) {
  // A sleek, multi-bar visualizer that animates based on active/playing state
  return (
    <div className="flex items-center justify-center gap-1 h-12 w-32 opacity-80">
      {[...Array(5)].map((_, i) => (
        <div
          key={i}
          className={`w-1.5 rounded-full bg-primary transition-all duration-300 ease-in-out ${
            isActive || isPlaying ? "animate-pulse" : "h-1 opacity-20"
          }`}
          style={{
            height: isActive || isPlaying ? `${Math.random() * 24 + 12}px` : "4px",
            animationDelay: `${i * 0.15}s`,
            animationDuration: isPlaying ? "0.8s" : "1.2s"
          }}
        />
      ))}
    </div>
  );
});
