import { Link, useLocation } from "wouter";
import { Mic, Clock, Ticket, Settings, Link2 } from "lucide-react";
import { useEffect } from "react";

export default function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();

  useEffect(() => {
    document.documentElement.classList.add("dark");
  }, []);

  const navLink = (href: string, label: string, icon?: React.ReactNode) => {
    const active = location === href;
    return (
      <Link
        href={href}
        className={`px-3 py-2 rounded-full text-sm font-medium transition-all outline-none flex items-center gap-1.5 ${
          active
            ? "bg-secondary text-primary"
            : "text-muted-foreground hover:text-foreground hover:bg-secondary/50"
        }`}
      >
        {icon}
        {label}
      </Link>
    );
  };

  return (
    <div className="min-h-[100dvh] flex flex-col bg-background text-foreground dark selection:bg-primary/30">
      <header className="flex-none border-b border-border/50 bg-background/80 backdrop-blur-md sticky top-0 z-50">
        <div className="container max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 group outline-none">
            <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
              <Mic className="w-4 h-4 text-primary" />
            </div>
            <span className="font-medium tracking-tight text-foreground group-hover:text-primary transition-colors">
              Support Agent
            </span>
          </Link>
          <nav className="flex items-center gap-1">
            {navLink("/", "Session")}
            {navLink("/history", "History", <Clock className="w-3.5 h-3.5" />)}
            {navLink("/tickets", "Tickets", <Ticket className="w-3.5 h-3.5" />)}
            {navLink("/admin", "Admin", <Settings className="w-3.5 h-3.5" />)}
            {navLink("/integrations", "Integrate", <Link2 className="w-3.5 h-3.5" />)}
          </nav>
        </div>
      </header>
      <main className="flex-1 flex flex-col">
        {children}
      </main>
    </div>
  );
}
