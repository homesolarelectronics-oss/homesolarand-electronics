"use client";

import { useState, useEffect, useRef } from "react";
import { Mail, MapPin, Phone, MailCheck, Shield, Factory } from "lucide-react";
import { SocialIcon } from "@/components/ui/SocialIcon";
import { usePathname } from "next/navigation";

type Message = {
  id: string;
  text: string;
  sender: "user" | "agent";
  timestamp: number;
};

// Suggestion questions
const generateSuggestions = () => {
  return [
    "Best selling solar panels",
    "Your location and contact",
    "Warranty information",
    "Shipping and delivery",
    "Installation guide",
    "Business hours",
    "Electronics categories",
    "Solar system products",
  ];
};

// ChatPanel component
export function ChatPanel({
  initialMessages,
}: {
  initialMessages: Message[];
}) {
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [open, setOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const pathname = usePathname();
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const messagesRef = useRef<HTMLDivElement>(null);

  // Generate suggestions once
  useEffect(() => {
    setSuggestions(generateSuggestions());
  }, []);

  // Handle sending a message
  const sendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;

    const newMessage: Message = {
      id: Date.now().toString(),
      text: input,
      sender: "user",
      timestamp: Date.now(),
    };

    setMessages((prev) => [...prev, newMessage]);
    setInput("");

    // Show typing indicator
    setIsTyping(true);

    // Simulate agent "thinking" with inline response logic
    setTimeout(() => {
      const lower = input.toLowerCase().trim();
      let response;

      // 1. Business hours
      if (
        lower.includes("hour") ||
        lower.includes("open") ||
        lower.includes("closing") ||
        lower.includes("schedule")
      ) {
        response = "We're open Monday to Saturday, 8:00 to 18:00 (Rwanda time). Closed on Sundays.";
      }
      // 2. Location/Contact
      else if (
        lower.includes("location") ||
        lower.includes("address") ||
        lower.includes("where are") ||
        lower.includes("contact") ||
        lower.includes("find us")
      ) {
        response =
          "Solar Home System & Electronic\n123 Renewable Energy Way, Kigali, RW\n📞 +250 788 835 517\n✉️ info@solarhometech.rw";
      }
      // 3. Phone/WhatsApp
      else if (
        lower.includes("phone") ||
        lower.includes("call") ||
        lower.includes("whatsapp") ||
        lower.includes("contact number")
      ) {
        response =
          "📱 WhatsApp: +250 783 110 111\n📞 Phone: +250 788 835 517\nWe're available Monday to Saturday, 8:00 to 18:00";
      }
      // 4. Best selling products
      else if (
        lower.includes("best selling") ||
        lower.includes("popular") ||
        lower.includes("recommend") ||
        lower.includes("top product")
      ) {
        response =
          "Our best selling products include solar panels (5kW and 10kW systems), lithium batteries, inverters, and solar water pumps. Would you like to see the full list with current pricing?";
      }
      // 5. Category info - Solar system
      else if (
        lower.includes("solar") ||
        lower.includes("panel") ||
        lower.includes("inverter") ||
        lower.includes("battery") ||
        lower.includes("charge") ||
        lower.includes("system")
      ) {
        if (
          !lower.includes("electronics") &&
          !lower.includes("inverter type") &&
          !lower.includes("battery type")
        ) {
          response =
            "We specialize in solar energy solutions for homes and businesses in Rwanda, including solar panels, inverters, batteries, solar water pumps, and lighting systems. Our products are factory-direct with verified supplier status.";
        } else {
          response = "";
        }
      }
      // 6. Category info - Electronics
      else if (
        lower.includes("electronics") ||
        lower.includes("component") ||
        lower.includes("device") ||
        lower.includes("gadget") ||
        lower.includes("audio") ||
        lower.includes("video")
      ) {
        response =
          "In addition to solar energy solutions, we offer electronics components and devices including inverters, batteries, chargers, and various electrical accessories for solar system installation and maintenance.";
      }
      // 7. Product search
      else if (
        lower.includes("show me") ||
        lower.includes("find") ||
        lower.includes("look up") ||
        lower.includes("search") ||
        lower.includes("what product")
      ) {
        response =
          "I can help you search for products! Try asking about " +
          '"best selling solar panels," "inverter prices," or specific product names. You can also ask about our categories: solar system components or electronics.';
      }
      // 8. FAQ fallback
      else if (
        lower.includes("faq") ||
        lower.includes("frequently") ||
        lower.includes("question") ||
        lower.includes("help") ||
        lower.includes("support")
      ) {
        response =
          "I'm here to help with your solar and electronics questions!\n\n" +
          "Try asking me:\n" +
          "• \"Business hours?\"\n" +
          "• \"Your location and contact?\"\n" +
          "• \"Best selling solar panels?\"\n" +
          "• \"Warranty information?\"\n" +
          "• \"Shipping and delivery?\"\n" +
          "• \"Installation guide?\"\n" +
          "• \"Electronics categories?\"\n\n" +
          "Or type your own question below.";
      }
      // Default: comprehensive help
      else {
        response =
          "I'm the Solar Assistant - I know about our solar panels, electronics, store policies, and products!\n\n" +
          "**I can help you with:**\n" +
          "• 🕐 **Business hours** and contact information\n" +
          "• 📍 **Location** and address\n" +
          "• 📦 **Best selling products** with prices\n" +
          "• 🛒 **Product searches** by name or type\n" +
          "• 🔌 **Solar system categories** (panels, inverters, batteries)\n" +
          "• 💻 **Electronics categories** and components\n" +
          "• 📋 **Shipping, delivery, and returns**\n" +
          "• ⚡ **Warranty and protection** information\n" +
          "• 🛠️ **Installation guidance**\n\n" +
          "**Try asking:**\n" +
          "• \"What are your business hours?\"\n" +
          "• \"Show me best selling solar panels\"\n" +
          "• \"What categories do you have?\"\n" +
          "• \"Your location and contact\"\n" +
          "• \"Warranty information\"\n" +
          "• \"Shipping and delivery policy\"\n\n" +
          "Or just type your question below!";
      }

      setMessages((prev) => [...prev, { id: Date.now().toString(), text: input, sender: "user", timestamp: Date.now() }]);
      setInput("");

      const agentMessage: Message = {
        id: Date.now().toString() + "a",
        text: response,
        sender: "agent",
        timestamp: Date.now(),
      };

      setMessages((prev) => [...prev, agentMessage]);
      setIsTyping(false);

      if (messagesRef.current) {
        messagesRef.current.scrollTo({
          top: messagesRef.current.scrollHeight,
          behavior: "smooth",
        });
      }
    }, 600);
  };

  // Focus input on mount
  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.focus();
    }
  }, []);

  const suggestionsList = suggestions.length > 0 ? suggestions : [
    "Best selling solar panels",
    "Your location and contact",
    "Warranty information",
  ];

  return (
    <div
      className="fixed bottom-24 right-6 w-80 max-w-sm bg-[var(--footer-bg)] text-[var(--footer-text)] rounded-2xl shadow-2xl border border-[var(--footer-border)] max-h-[70vh] overflow-y-auto z-50"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex border-b border-[var(--footer-border)] px-4 py-3">
        <h3 className="font-medium text-[13px] uppercase tracking-wider">
          Solar Assistant
        </h3>
        <button
          onClick={() => setOpen(false)}
          className="ml-auto text-[var(--footer-muted)] hover:text-white transition-colors"
          aria-label="Close chat"
        >
          ×
        </button>
      </div>

      <div
        className="p-4 flex-1 space-y-2"
        ref={messagesRef}
        onScroll={() => {
          const { scrollTop, scrollHeight, clientHeight } = messagesRef.current!;
          if (scrollTop + clientHeight >= scrollHeight - 20) {
          }
        }}
      >
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.sender === "user" ? "justify-end" : "justify-start"} mb-3`}
          >
            <div
              className={`max-w-[80%] px-3 py-2 rounded-md ${
                msg.sender === "user"
                  ? "bg-[var(--primary)] text-white"
                  : "bg-[var(--footer-card)] text-[var(--footer-text)]"}
              `}
            >
              <p className="text-[12px] leading-relaxed">{msg.text}</p>
              <p className="text-[10px] opacity-60">
                {new Date(msg.timestamp).toLocaleTimeString(undefined, {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </p>
            </div>
          </div>
        ))}

        {isTyping && messages.length > 0 && (
          <div className="flex justify-start mb-3">
            <div
              className="bg-[var(--footer-card)] px-3 py-2 rounded-md max-w-[80%] text-[12px]"
            >
              <div className="flex items-center gap-2 mb-1">
                <div className="w-8 h-8 rounded-full bg-[var(--footer-border)] flex items-center justify-center">
                  <span className="text-[10px] font-bold">AI</span>
                </div>
                <span className="text-[10px] opacity-70">Solar Assistant</span>
              </div>
              <div className="h-3 w-6 rounded-full bg-[var(--footer-border)] animate-bounce"></div>
            </div>
          </div>
        )}

        {/* Suggestion chips */}
        {suggestions.length > 0 && !isTyping && (
          <div className="flex flex-wrap gap-2 px-4 pb-4">
            {suggestionsList.slice(0, 6).map((suggestion) => (
              <button
                key={suggestion}
                onClick={() => {
                  setInput(suggestion);
                  sendMessage({ preventDefault: () => {} } as React.FormEvent);
                }}
                className="text-[10px] text-[var(--footer-muted)] hover:text-[var(--primary)] transition-colors rounded-sm py-1.5 px-3 capitalize"
              >
                {suggestion}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Input area */}
      <div className="px-4 py-3 border-t border-[var(--footer-border)]">
        <form onSubmit={sendMessage} className="flex gap-2">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type your question..."
            rows={1}
            className="flex-1 rounded-md px-3 py-2 border border-[var(--footer-border)] bg-[var(--footer-card)] text-[var(--footer-text)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)] focus:border-transparent"
            aria-label="Message Solar Assistant"
            required
          />
          <button
            type="submit"
            disabled={isTyping}
            className="px-4 py-2 rounded-md bg-[var(--primary)] text-white font-medium hover:bg-blue-600 transition-colors disabled:opacity-50"
            aria-disabled={isTyping}
            title="Send message"
          >
            {isTyping ? "Sending..." : "Send"}
          </button>
        </form>
      </div>
    </div>
  );
}