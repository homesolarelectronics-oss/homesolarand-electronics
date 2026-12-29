"use client";

import { useState } from "react";
import { AgentButton } from "./AgentButton";
import { ChatPanel } from "./ChatPanel";

type Message = {
  id: string;
  text: string;
  sender: "user" | "agent";
  timestamp: number;
};

export function Agent({
  initialMessages,
}: {
  initialMessages: Message[];
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <AgentButton onToggle={setOpen} />

      <ChatPanel
        initialMessages={initialMessages}
      />
    </>
  );
}