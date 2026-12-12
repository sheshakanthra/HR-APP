import { createContext, useContext, useRef, useState } from "react";
import type { ReactNode } from "react";
import { apiFetch } from "./api";
import type { AgentSource, ChatResponse } from "./types";

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  sources?: AgentSource[] | null;
}

interface ChatState {
  messages: ChatMessage[];
  busy: boolean;
  /** Why the last question got no answer, or null. */
  error: unknown;
  send: (text: string) => void;
  retry: () => void;
  reset: () => void;
}

const ChatContext = createContext<ChatState | null>(null);

/**
 * Holds the current conversation above the pages, so opening a source and coming
 * back doesn't lose it. Kept in memory only (people tell HR private things) and
 * gone on sign-out, when the layout that renders this unmounts.
 */
export function ChatProvider({ children }: { children: ReactNode }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [conversationId, setConversationId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  // Bumped by reset() so a reply to an abandoned conversation is ignored.
  const session = useRef(0);

  async function ask(text: string) {
    const current = session.current;
    const stale = () => session.current !== current;
    setError(null);
    setBusy(true);
    try {
      const res = await apiFetch<ChatResponse>("/agent/chat", {
        method: "POST",
        body: JSON.stringify({ message: text, conversation_id: conversationId }),
      });
      if (stale()) return;
      setConversationId(res.conversation_id);
      const { content, sources } = res.reply;
      setMessages((m) => [...m, { role: "assistant", content, sources }]);
    } catch (err) {
      if (!stale()) setError(err);
    } finally {
      if (!stale()) setBusy(false);
    }
  }

  function send(text: string) {
    const message = text.trim();
    if (!message || busy) return;
    setMessages((m) => [...m, { role: "user", content: message }]);
    void ask(message);
  }

  /** Ask the last question again without repeating it in the transcript. */
  function retry() {
    const last = messages[messages.length - 1];
    if (last?.role === "user" && !busy) void ask(last.content);
  }

  function reset() {
    session.current += 1;
    setMessages([]);
    setConversationId(null);
    setBusy(false);
    setError(null);
  }

  return (
    <ChatContext.Provider value={{ messages, busy, error, send, retry, reset }}>
      {children}
    </ChatContext.Provider>
  );
}

export function useChat(): ChatState {
  const ctx = useContext(ChatContext);
  if (!ctx) throw new Error("useChat must be used within ChatProvider");
  return ctx;
}
