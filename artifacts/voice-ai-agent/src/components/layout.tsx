import { Link, useLocation } from "wouter";
import { Mic, Clock } from "lucide-react";
import { useEffect } from "react";

export default function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();

  // Force dark mode on root document for consistency
  useEffect(() => {
    document.documentElement.classList.add("dark");
  }, []);

  return (
    <div className="min-h-[100dvh] flex flex-col bg-background text-foreground dark selection:bg-primary/30">
      <header className="flex-none border-b border-border/50 bg-background/80 backdrop-blur-md sticky top-0 z-50">
        <div className="container max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 group outline-none">
            <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
              <Mic className="w-4 h-4 text-primary" />
            </div>
            <span className="font-medium tracking-tight text-foreground group-hover:text-primary transition-colors">
              Voice Interface
            </span>
          </Link>
          <nav className="flex items-center gap-1">
            <Link 
              href="/" 
              className={`px-4 py-2 rounded-full text-sm font-medium transition-all outline-none ${
                location === "/" 
                  ? "bg-secondary text-primary" 
                  : "text-muted-foreground hover:text-foreground hover:bg-secondary/50"
              }`}
            >
              Session
            </Link>
            <Link 
              href="/history" 
              className={`px-4 py-2 rounded-full text-sm font-medium transition-all outline-none flex items-center gap-2 ${
                location === "/history" 
                  ? "bg-secondary text-primary" 
                  : "text-muted-foreground hover:text-foreground hover:bg-secondary/50"
              }`}
            >
              <Clock className="w-4 h-4" />
              History
            </Link>
          </nav>
        </div>
      </header>
      <main className="flex-1 flex flex-col">
        {children}
      </main>
    </div>
  );
}
