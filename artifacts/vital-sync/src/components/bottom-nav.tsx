import { Link, useLocation } from "wouter";
import { Home, Target, Sword, Utensils, Dumbbell, MessageSquare, User } from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
  { href: "/dashboard", icon: Home, label: "Home" },
  { href: "/missions", icon: Target, label: "Missions" },
  { href: "/challenges", icon: Sword, label: "Challenges" },
  { href: "/meals", icon: Utensils, label: "Meals" },
  { href: "/workouts", icon: Dumbbell, label: "Workouts" },
  { href: "/coach", icon: MessageSquare, label: "Coach" },
  { href: "/profile", icon: User, label: "Profile" },
];

export function BottomNav() {
  const [location] = useLocation();

  if (location === "/" || location === "/login" || location === "/signup") {
    return null;
  }

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-md border-t border-border pb-safe">
      <div className="flex items-center justify-around px-2 py-2 max-w-md mx-auto overflow-x-auto">
        {navItems.map((item) => {
          const isActive = location.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center justify-center w-14 h-14 rounded-xl transition-all duration-200",
                isActive 
                  ? "text-primary bg-primary/10 shadow-[0_0_15px_rgba(0,255,0,0.15)]" 
                  : "text-muted-foreground hover:text-foreground hover:bg-accent/5"
              )}
            >
              <item.icon className={cn("w-6 h-6 mb-1", isActive && "animate-pulse-slow")} />
              <span className="text-[10px] font-medium leading-none">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
