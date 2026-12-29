import Image from "next/image";
import { useState } from "react";

type AgentButtonProps = {
  defaultOpen?: boolean;
  onToggle: (open: boolean) => void;
};

export function AgentButton({
  defaultOpen = false,
  onToggle,
}: AgentButtonProps) {
  const [open, setOpen] = useState(defaultOpen);

  // Sync with parent when defaultOpen changes (initial mount)
  // In a real app, would use effect, but for simplicity we let parent manage

  return (
    <button
      onClick={() => setOpen(true)}
      className="fixed bottom-6 right-6 z-50 flex items-center justify-center rounded-full bg-[var(--footer-primary)] py-3 px-5 shadow-lg hover:bg-blue-600 transition-colors"
      aria-label="Chat with Solar Assistant"
    >
      <Image
        src="/icons/sun.svg"
        alt="Solar assistant"
        width={32}
        height={32}
        className="h-6 w-6"
      />
      <span className="ml-2 text-sm font-medium text-white">Assistant</span>
    </button>
  );
}