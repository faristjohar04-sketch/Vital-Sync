import { useState, useRef, useEffect } from "react";
import { useSendCoachMessage } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Send, Zap, Bot, User } from "lucide-react";

interface Message {
  id: string;
  role: "user" | "coach";
  content: string;
}

const QUICK_PROMPTS = [
  { label: "Report Status", message: "Report status" },
  { label: "Mission Help", message: "Help with today's mission" },
  { label: "What's Holding Me Back?", message: "What's holding me back?" },
];

export function CoachPage() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "1",
      role: "coach",
      content: "VIPER ONLINE. I AM YOUR PERFORMANCE COMMANDER. YOUR EXCUSES END HERE. REPORT STATUS, OPERATIVE.",
    },
  ]);
  const [input, setInput] = useState("");
  const sendMessage = useSendCoachMessage();
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = (e: React.FormEvent | null, override?: string) => {
    if (e) e.preventDefault();
    const userMsg = (override ?? input).trim();
    if (!userMsg || sendMessage.isPending) return;
    setInput("");

    const newMsg: Message = { id: Date.now().toString(), role: "user", content: userMsg };
    setMessages((prev) => [...prev, newMsg]);

    sendMessage.mutate({ data: { message: userMsg } }, {
      onSuccess: (response) => {
        setMessages((prev) => [
          ...prev,
          { id: Date.now().toString(), role: "coach", content: response.reply },
        ]);
      },
      onError: () => {
        setMessages((prev) => [
          ...prev,
          { id: Date.now().toString(), role: "coach", content: "COMMUNICATION LINK SEVERED. RETRY TRANSMISSION." },
        ]);
      },
    });
  };

  return (
    <div className="h-[100dvh] flex flex-col p-4 md:p-8 max-w-4xl mx-auto pb-24 md:pb-8">
      <header className="flex-none mb-4 pt-4 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-black uppercase tracking-tight text-white flex items-center gap-3">
            <Zap className="w-8 h-8 text-primary" /> VIPER Command
          </h1>
          <p className="text-muted-foreground uppercase text-sm font-bold tracking-wider mt-1 text-primary animate-pulse">
            Secure channel established
          </p>
        </div>
      </header>

      {/* Quick prompt pills */}
      <div className="flex-none flex gap-2 mb-3 flex-wrap">
        {QUICK_PROMPTS.map((p) => (
          <button
            key={p.label}
            onClick={() => handleSend(null, p.message)}
            disabled={sendMessage.isPending}
            className="px-3 py-1.5 rounded-full border border-primary/30 bg-primary/10 text-primary text-xs font-bold uppercase tracking-wider hover:bg-primary/20 transition-colors disabled:opacity-50"
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="flex-1 bg-card border border-card-border rounded-3xl overflow-hidden flex flex-col shadow-[0_0_30px_rgba(0,255,0,0.02)] relative">
        <div className="absolute inset-0 pointer-events-none opacity-5 bg-[linear-gradient(rgba(255,255,255,0.1)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.1)_1px,transparent_1px)] bg-[size:20px_20px]" />

        <div
          ref={scrollRef}
          className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6 relative z-10 scroll-smooth"
        >
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex gap-4 max-w-[85%] ${msg.role === "user" ? "ml-auto flex-row-reverse" : "mr-auto"} animate-in fade-in slide-in-from-bottom-2`}
            >
              <div
                className={`w-10 h-10 rounded-xl shrink-0 flex items-center justify-center border ${
                  msg.role === "user"
                    ? "bg-secondary border-border"
                    : "bg-primary/20 border-primary shadow-[0_0_15px_rgba(0,255,0,0.2)]"
                }`}
              >
                {msg.role === "user" ? <User className="w-5 h-5 text-muted-foreground" /> : <Bot className="w-5 h-5 text-primary" />}
              </div>
              <div
                className={`p-4 rounded-2xl ${
                  msg.role === "user"
                    ? "bg-secondary text-white rounded-tr-none"
                    : "bg-background border border-primary/30 text-white rounded-tl-none uppercase font-mono text-sm tracking-wide shadow-[inset_0_0_20px_rgba(0,255,0,0.05)]"
                }`}
              >
                {msg.content}
              </div>
            </div>
          ))}
          {sendMessage.isPending && (
            <div className="flex gap-4 max-w-[85%] mr-auto animate-in fade-in">
              <div className="w-10 h-10 rounded-xl shrink-0 flex items-center justify-center border bg-primary/10 border-primary/50">
                <Bot className="w-5 h-5 text-primary animate-pulse" />
              </div>
              <div className="p-4 rounded-2xl bg-background border border-primary/30 text-primary uppercase font-mono text-sm rounded-tl-none flex items-center gap-1">
                <span className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                <span className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                <span className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
              </div>
            </div>
          )}
        </div>

        <div className="flex-none p-4 bg-background border-t border-card-border relative z-10">
          <form onSubmit={handleSend} className="flex gap-2">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Report to VIPER..."
              disabled={sendMessage.isPending}
              className="flex-1 h-14 bg-card border-card-border focus:border-primary focus:ring-primary/20 text-lg rounded-xl pl-4 font-mono uppercase placeholder:normal-case placeholder:text-muted-foreground/50"
            />
            <Button
              type="submit"
              disabled={!input.trim() || sendMessage.isPending}
              size="icon"
              className="h-14 w-14 rounded-xl bg-primary text-black hover:bg-primary/90 hover:shadow-[0_0_15px_rgba(0,255,0,0.4)] transition-all shrink-0"
            >
              <Send className="w-6 h-6" />
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
