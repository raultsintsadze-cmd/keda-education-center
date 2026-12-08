"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { MessageCircle, Send, X, RotateCcw } from "lucide-react";
import { detectPII } from "@/lib/mado/pii";

export interface MadoText {
  label: string;
  open: string;
  title: string;
  subtitle: string;
  placeholder: string;
  send: string;
  close: string;
  privacy: string;
  thinking: string;
  error: string;
  limit: string;
  tooLong: string;
  piiWarning: string;
  reset: string;
}

const MAX = 500;

function sessionId(): string {
  const k = "keda.mado.session";
  let v = sessionStorage.getItem(k);
  if (!v) {
    v = crypto.randomUUID();
    sessionStorage.setItem(k, v);
  }
  return v;
}

/** Renders text with Markdown links, allowing only links within this site. */
function RichText({ text }: { text: string }) {
  const out: ReactNode[] = [];
  const re = /\[([^\]]{1,120})\]\(([^)\s]{1,300})\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    out.push(text.slice(last, m.index));
    let href = m[2];
    if (href.startsWith("https://kedacec.edu.ge")) href = href.slice("https://kedacec.edu.ge".length) || "/";
    if (href.startsWith("/") && !href.startsWith("//")) {
      out.push(
        <a key={i++} href={href} className="link font-semibold">
          {m[1]}
        </a>,
      );
    } else out.push(m[1]);
    last = m.index + m[0].length;
  }
  out.push(text.slice(last));
  return (
    <>
      {out.map((p, idx) => (
        <span key={idx}>{typeof p === "string" ? p.replace(/\*\*(.+?)\*\*/g, "$1") : p}</span>
      ))}
    </>
  );
}

export function MadoWidget({
  locale,
  greeting,
  quickQuestions,
  phone,
  text,
}: {
  locale: string;
  greeting: string;
  quickQuestions: string[];
  phone: string;
  text: MadoText;
}) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const openerRef = useRef<HTMLButtonElement>(null);
  const path = usePathname();

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/mado",
        body: () => ({ sessionId: sessionId(), locale }),
      }),
    [locale],
  );
  const { messages, sendMessage, status, error, setMessages, clearError } = useChat({ transport });
  const busy = status === "submitted" || status === "streaming";

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages, status]);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        openerRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const errorCode = error ? /"code"\s*:\s*"(\w+)"/.exec(error.message)?.[1] ?? "error" : null;
  const errorText =
    errorCode === "rate" || errorCode === "budget" || errorCode === "disabled" || errorCode === "conversation"
      ? text.limit.replace("{phone}", phone)
      : errorCode === "tooLong"
        ? text.tooLong.replace("{max}", String(MAX))
        : errorCode
          ? text.error.replace("{phone}", phone)
          : null;

  function submit(value: string) {
    const v = value.trim();
    if (!v || busy) return;
    if (v.length > MAX) {
      setNotice(text.tooLong.replace("{max}", String(MAX)));
      return;
    }
    // Personal data never leaves the browser unredacted on the server, but warn the user right away.
    setNotice(detectPII(v).length ? text.piiWarning : null);
    if (error) clearError();
    sendMessage({ text: v });
    setInput("");
  }

  // Keep clear of the course page's mobile action bar and the registration form's final submit button.
  const onRegister = /\/register/.test(path);
  const onCourse = /\/courses\/[^/]+$/.test(path);
  const btnPos = onCourse ? "bottom-24 md:bottom-6" : "bottom-4 md:bottom-6";

  return (
    <>
      {!open && (
        <button
          ref={openerRef}
          type="button"
          onClick={() => setOpen(true)}
          aria-label={text.open}
          data-testid="mado-button"
          className={`fixed right-4 z-40 ${btnPos} ${onRegister ? "hidden md:inline-flex" : "inline-flex"} min-h-12 items-center gap-2 rounded-full bg-forest px-5 py-3 font-semibold text-white shadow-lg hover:bg-forest-dark focus-visible:outline-offset-4 print:hidden`}
        >
          <MessageCircle aria-hidden className="size-5" />
          {text.label}
        </button>
      )}
      {open && (
        <div
          role="dialog"
          aria-modal="false"
          aria-labelledby="mado-title"
          data-testid="mado-panel"
          className="fixed inset-0 z-50 flex flex-col bg-ivory md:inset-auto md:bottom-6 md:right-6 md:h-[min(40rem,calc(100dvh-3rem))] md:w-[26rem] md:rounded-xl md:border md:border-line md:shadow-2xl print:hidden"
        >
          <header className="flex items-center justify-between gap-2 border-b border-line bg-forest px-4 py-3 text-white md:rounded-t-xl">
            <div>
              <h2 id="mado-title" className="font-serif text-lg font-semibold leading-tight">{text.title}</h2>
              <p className="text-sm text-white/85">{text.subtitle}</p>
            </div>
            <div className="flex gap-1">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setMessages([]);
                    setNotice(null);
                    if (error) clearError();
                  }}
                  className="inline-flex size-11 items-center justify-center rounded-md hover:bg-white/15"
                  aria-label={text.reset}
                  title={text.reset}
                >
                  <RotateCcw aria-hidden className="size-5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setTimeout(() => openerRef.current?.focus(), 0);
                }}
                className="inline-flex size-11 items-center justify-center rounded-md hover:bg-white/15"
                aria-label={text.close}
              >
                <X aria-hidden className="size-6" />
              </button>
            </div>
          </header>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite" aria-busy={busy}>
            <p className="rounded-lg bg-white p-3 shadow-sm" data-testid="mado-greeting">{greeting}</p>
            {messages.length === 0 && quickQuestions.length > 0 && (
              <ul className="flex flex-wrap gap-2">
                {quickQuestions.map((q) => (
                  <li key={q}>
                    <button type="button" className="chip min-h-11" onClick={() => submit(q)}>
                      {q}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {messages.map((m) => {
              const body = m.parts
                .filter((p) => p.type === "text")
                .map((p) => (p as { text: string }).text)
                .join("");
              if (!body) return null;
              return m.role === "user" ? (
                <p key={m.id} className="ml-8 whitespace-pre-wrap rounded-lg bg-forest-tint p-3">
                  {body}
                </p>
              ) : (
                <p key={m.id} className="mr-4 whitespace-pre-wrap rounded-lg bg-white p-3 shadow-sm" data-testid="mado-answer">
                  <RichText text={body} />
                </p>
              );
            })}
            {status === "submitted" && <p className="text-muted">{text.thinking}</p>}
            {errorText && (
              <p role="alert" className="rounded-lg border-l-4 border-danger bg-danger-tint p-3" data-testid="mado-error">
                {errorText}
              </p>
            )}
          </div>

          <form
            className="border-t border-line bg-white p-3 md:rounded-b-xl"
            onSubmit={(e) => {
              e.preventDefault();
              submit(input);
            }}
          >
            {notice && (
              <p role="status" className="mb-2 rounded-md bg-ochre-tint p-2 text-sm" data-testid="mado-notice">
                {notice}
              </p>
            )}
            <p className="mb-2 text-xs text-muted">{text.privacy}</p>
            <div className="flex items-end gap-2">
              <label htmlFor="mado-input" className="sr-only">
                {text.placeholder}
              </label>
              <textarea
                id="mado-input"
                ref={inputRef}
                value={input}
                rows={1}
                maxLength={MAX + 50}
                onChange={(e) => {
                  setInput(e.target.value);
                  if (detectPII(e.target.value).length) setNotice(text.piiWarning);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    submit(input);
                  }
                }}
                placeholder={text.placeholder}
                className="input max-h-32 min-h-11 flex-1 resize-none"
                data-testid="mado-input"
              />
              <button type="submit" className="btn btn-primary min-w-11 px-3" disabled={busy || !input.trim()} aria-label={text.send}>
                <Send aria-hidden className="size-5" />
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
