"use client";

import { useState, useRef, useEffect, Fragment } from "react";
import { Send, Loader2, X, MessageSquare, Copy, Check } from "lucide-react";

type Message = {
  role: "user" | "assistant";
  content: string;
};

type Props = {
  testCaseId?: string;
  runId?: string;
  onClose: () => void;
};

function renderMessage(content: string): React.ReactNode {
  // Split into code blocks and non-code-block segments
  const parts = content.split(/(```[\s\S]*?```)/g);

  return parts.map((part, i) => {
    // Code block
    if (part.startsWith("```") && part.endsWith("```")) {
      const inner = part.slice(3, -3);
      // Strip optional language identifier on first line
      const firstNewline = inner.indexOf("\n");
      const code = firstNewline >= 0 ? inner.slice(firstNewline + 1) : inner;
      return <CodeBlock key={i} code={code} />;
    }

    // Inline formatting
    return <Fragment key={i}>{renderInline(part)}</Fragment>;
  });
}

function renderInline(text: string): React.ReactNode[] {
  // Process bold and inline code
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return tokens.map((token, i) => {
    if (token.startsWith("**") && token.endsWith("**")) {
      return <strong key={i}>{token.slice(2, -2)}</strong>;
    }
    if (token.startsWith("`") && token.endsWith("`")) {
      return (
        <code
          key={i}
          className="px-1 py-0.5 rounded text-[11px] bg-secondary font-mono"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    // Convert newlines to <br>
    const lines = token.split("\n");
    return (
      <Fragment key={i}>
        {lines.map((line, j) => (
          <Fragment key={j}>
            {j > 0 && <br />}
            {line}
          </Fragment>
        ))}
      </Fragment>
    );
  });
}

function CodeBlock({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="relative my-2 group">
      <pre className="text-xs font-mono bg-input rounded-lg p-3 overflow-auto whitespace-pre-wrap leading-relaxed border border-border">
        {code}
      </pre>
      <button
        onClick={handleCopy}
        className="absolute top-2 right-2 p-1 rounded bg-secondary hover:bg-accent transition-colors opacity-0 group-hover:opacity-100"
        title="Copy code"
      >
        {copied ? (
          <Check className="h-3 w-3 text-green-500" />
        ) : (
          <Copy className="h-3 w-3 text-muted-foreground" />
        )}
      </button>
    </div>
  );
}

const QUICK_ACTIONS = [
  "Why did this fail?",
  "Fix the code",
  "Explain the error",
  "Suggest improvements",
];

export function DebugChat({ testCaseId, runId, onClose }: Props) {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content:
        "I can see the test context. What would you like help with?",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const sendMessage = async (text?: string) => {
    const content = text || input.trim();
    if (!content || loading) return;

    const userMessage: Message = { role: "user", content };
    const updated = [...messages, userMessage];
    setMessages(updated);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: updated,
          testCaseId,
          runId,
        }),
      });
      const data = await res.json();
      if (data.error) {
        setMessages([
          ...updated,
          { role: "assistant", content: `Error: ${data.error}` },
        ]);
      } else {
        setMessages([
          ...updated,
          { role: "assistant", content: data.message },
        ]);
      }
    } catch (err) {
      setMessages([
        ...updated,
        {
          role: "assistant",
          content: `Failed to get response: ${err}`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <div className="fixed inset-y-0 right-0 w-[400px] max-w-full bg-background border-l border-border shadow-xl flex flex-col z-50">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-primary" />
          <span className="text-sm font-semibold">Debug Chat</span>
        </div>
        <button
          onClick={onClose}
          className="p-1 rounded hover:bg-accent transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
        {messages.map((msg, i) => (
          <div
            key={i}
            className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[85%] rounded-lg px-3 py-2 text-sm ${
                msg.role === "user"
                  ? "bg-primary text-primary-foreground"
                  : "bg-secondary text-foreground"
              }`}
            >
              {msg.role === "assistant"
                ? renderMessage(msg.content)
                : msg.content}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
            <div className="bg-secondary rounded-lg px-3 py-2">
              <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Quick actions */}
      <div className="px-4 pb-2 flex gap-1.5 flex-wrap">
        {QUICK_ACTIONS.map((action) => (
          <button
            key={action}
            onClick={() => sendMessage(action)}
            disabled={loading}
            className="text-[11px] px-2 py-1 rounded-full border border-border bg-secondary hover:bg-accent transition-colors text-muted-foreground hover:text-foreground disabled:opacity-40"
          >
            {action}
          </button>
        ))}
      </div>

      {/* Input area */}
      <div className="px-4 pb-4 pt-1">
        <div className="flex items-end gap-2 border border-border rounded-lg bg-input px-3 py-2">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask about this test..."
            rows={1}
            className="flex-1 bg-transparent border-none outline-none text-sm resize-none max-h-24 focus:ring-0 p-0"
          />
          <button
            onClick={() => sendMessage()}
            disabled={!input.trim() || loading}
            className="p-1.5 rounded-lg bg-primary text-primary-foreground hover:opacity-90 transition-opacity disabled:opacity-40 shrink-0"
          >
            <Send className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
