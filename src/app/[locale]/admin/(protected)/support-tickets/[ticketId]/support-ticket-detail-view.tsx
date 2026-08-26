"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useTranslations, useFormatter } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icon";
import { DynamicForm, type DynamicFieldConfig } from "@/components/ui/dynamic-form";
import { cn } from "@/lib/cn";
import { updateTicketStatusAction, createReplyAction, getRecentMessagesAction } from "../actions";
import { replySchema, type ReplyFormValues } from "../validation";
import type { Person, SupportMessage, SupportTicket, TicketStatus } from "@/lib/auth/types";

// Every open ticket thread polls independently — at 100 concurrent viewers
// that's 100 requests per interval, so this errs slower than a "real" chat
// would (8s, not 1-2s), and each tick now asks for only new messages since
// the last one (see getRecentMessagesAction) instead of re-fetching the
// whole thread every time.
const MESSAGE_POLL_INTERVAL_MS = 8000;

const STATUS_TONE: Record<TicketStatus, "attention" | "info" | "normal" | "neutral"> = {
  open: "attention",
  in_progress: "info",
  resolved: "normal",
  closed: "neutral",
};

const TICKET_STATUSES: TicketStatus[] = [ "open", "in_progress", "resolved", "closed" ];

function personName(person: Person | null, fallback: string): string {
  if (!person) return fallback;
  return `${person.firstName} ${person.lastName}`.trim();
}

export function SupportTicketDetailView({
  ticket: initialTicket,
  initialMessages,
  submitter,
  currentPersonId,
  canUpdateStatus,
  canReply,
}: {
  ticket: SupportTicket;
  initialMessages: SupportMessage[];
  submitter: Person | null;
  /** Whoever is looking at this thread right now — their own messages render on the right, the other party's on the left, so a resident and an admin each see themselves on their own side (same convention as any messaging app). */
  currentPersonId?: string;
  canUpdateStatus: boolean;
  canReply: boolean;
}) {
  const t = useTranslations("SupportTicketsPage");
  const format = useFormatter();
  const [ ticket, setTicket ] = useState<SupportTicket>(initialTicket);
  const [ messages, setMessages ] = useState<SupportMessage[]>(initialMessages);
  const [ replyError, setReplyError ] = useState<string | undefined>();
  // Bumped only after this user's own reply is sent, to remount (and so
  // clear) the reply field — deliberately NOT tied to messages.length,
  // since polling can also grow that array with the other party's replies
  // while this user is mid-draft, which must not wipe what they're typing.
  const [ replyResetKey, setReplyResetKey ] = useState(0);
  const [ isPending, startTransition ] = useTransition();

  // Watermark for polling: start from the newest message already on screen
  // (or now, if the thread's empty) so the first poll only asks for what's
  // actually new, not the whole thread again. Only ever needs computing
  // once, from the initial props, hence the empty dep array.
  const initialSince = useMemo(() => {
    if (initialMessages.length === 0) return new Date().toISOString();
    return initialMessages.reduce((max, m) => (m.createdAt > max ? m.createdAt : max), initialMessages[ 0 ].createdAt);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const lastFetchedAtRef = useRef<string>(initialSince);

  // Polls for new messages so a reply from the other party (resident or
  // admin) shows up while this thread is open, without a manual refresh.
  // Backed by GET /support-messages/recent?since= (one cheap indexed query)
  // rather than re-fetching the entire thread every tick — every open
  // thread polls independently, so keeping each tick lightweight matters at
  // scale. Runs on an interval rather than reacting to any state, so
  // there's no synchronous setState in the effect body itself — only
  // inside the async tick, once new data actually arrives. Skips the
  // request while the tab is backgrounded and catches up on refocus.
  useEffect(() => {
    const poll = async () => {
      if (document.visibilityState === "hidden") return;
      const since = lastFetchedAtRef.current;
      const newMessages = await getRecentMessagesAction(ticket.id, since);
      lastFetchedAtRef.current = new Date().toISOString();
      if (newMessages.length === 0) return;

      setMessages((prev) => {
        const existingIds = new Set(prev.map((message) => message.id));
        const toAdd = newMessages.filter((message) => !existingIds.has(message.id));
        return toAdd.length === 0 ? prev : [ ...prev, ...toAdd ];
      });
    };

    const interval = setInterval(poll, MESSAGE_POLL_INTERVAL_MS);

    const handleVisibility = () => {
      if (document.visibilityState === "visible") poll();
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [ ticket.id ]);

  const handleStatusChange = (status: TicketStatus) => {
    if (status === ticket.status) return;
    startTransition(async () => {
      const result = await updateTicketStatusAction(ticket.id, status);
      if (result.error || !result.ticket) return;
      setTicket(result.ticket);
    });
  };

  const handleReply = (values: ReplyFormValues) => {
    setReplyError(undefined);
    startTransition(async () => {
      const formData = new FormData();
      formData.set("message", values.message);

      const result = await createReplyAction(ticket.id, formData);
      if (result.error || !result.message) {
        setReplyError(t(`replyForm.errors.${result.error ?? "INTERNAL_ERROR"}`));
        return;
      }

      setMessages((prev) => [ ...prev, result.message! ]);
      setReplyResetKey((key) => key + 1);
    });
  };

  const replyFields: DynamicFieldConfig<ReplyFormValues>[] = [
    {
      name: "message",
      label: t("replyForm.messageLabel"),
      placeholder: t("replyForm.messagePlaceholder"),
      type: "text",
      icon: <Icon name="send" size={18} strokeWidth={1.75} />,
    },
  ];

  const sortedMessages = [ ...messages ].sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  return (
    <div>
      <Link
        href="/admin/support-tickets"
        className="inline-flex items-center gap-2 text-sm font-medium text-text-secondary transition-colors hover:text-brand-700"
      >
        <Icon name="arrow-left" size={16} strokeWidth={1.75} />
        {t("backToTickets")}
      </Link>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-4 rounded-card bg-surface-0 p-5 shadow-[0_12px_28px_rgba(10,34,41,0.08)] ring-1 ring-border/60">
        <div className="flex items-start gap-4">
          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700 ring-4 ring-brand-500/10">
            <Icon name="message-square-warning" size={26} strokeWidth={1.75} />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-heading text-2xl font-bold text-text-primary">{ticket.subject}</h1>
              <Badge tone="secondary">{t(`type.${ticket.ticketType}`)}</Badge>
              <Badge tone={STATUS_TONE[ ticket.status ]}>{t(`status.${ticket.status}`)}</Badge>
            </div>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-medium text-text-secondary">
              <span className="flex items-center gap-1">
                <Icon name="user" size={13} strokeWidth={2} />
                {personName(submitter, t("unknownPerson"))}
              </span>
              <span className="flex items-center gap-1">
                <Icon name="calendar" size={13} strokeWidth={2} />
                {format.dateTime(new Date(ticket.createdAt), { dateStyle: "medium" })}
              </span>
            </p>
            <p className="mt-3 max-w-2xl text-sm font-normal text-text-secondary">{ticket.description}</p>
          </div>
        </div>

        {canUpdateStatus && (
          <div className="flex shrink-0 items-center gap-0.5 rounded-pill bg-surface-1 p-0.5">
            {TICKET_STATUSES.map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => handleStatusChange(status)}
                disabled={isPending}
                className={cn(
                  "rounded-pill px-2.5 py-1.5 text-xs font-semibold transition-colors",
                  ticket.status === status
                    ? "bg-surface-0 text-brand-700 shadow-sm"
                    : "text-text-secondary hover:text-text-primary"
                )}
              >
                {t(`status.${status}`)}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="mt-6 rounded-card bg-surface-0 shadow-[0_12px_28px_rgba(10,34,41,0.08)] ring-1 ring-border/60">
        <div className="border-b border-border/60 px-5 py-4">
          <h2 className="font-heading text-base font-bold text-text-primary">{t("thread")}</h2>
        </div>

        <div className="flex flex-col gap-2.5 bg-surface-2/60 p-5">
          {sortedMessages.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-6 py-8 text-center">
              <Icon name="inbox" size={22} strokeWidth={1.5} className="text-text-secondary" />
              <p className="text-sm font-medium text-text-secondary">{t("empty.messages")}</p>
            </div>
          ) : (
            sortedMessages.map((message, index) => {
              // Relative to whoever's looking — the viewer's own messages
              // render on the right regardless of role, so a resident sees
              // themselves on the right with admin on the left, and an
              // admin sees themselves on the right with that resident on
              // the left. Same convention on both sides, just mirrored,
              // like any messaging app.
              const isMine = message.authorPersonId !== undefined && message.authorPersonId === currentPersonId;
              const isAdministration = message.authorType === "administration";
              const previous = sortedMessages[ index - 1 ];
              const isGrouped = previous !== undefined && previous.authorType === message.authorType;

              return (
                <div
                  key={message.id}
                  className={cn("flex items-end gap-2", isMine ? "flex-row-reverse" : "flex-row", isGrouped ? "mt-0" : "mt-2")}
                >
                  <span
                    className={cn(
                      "flex h-7 w-7 shrink-0 items-center justify-center rounded-full ring-1",
                      isGrouped
                        ? "invisible"
                        : isMine
                          ? "bg-brand-500 text-white ring-brand-500/30"
                          : "bg-surface-0 text-secondary-700 ring-border/60"
                    )}
                  >
                    <Icon name={isAdministration ? "shield-check" : "user"} size={13} strokeWidth={1.75} />
                  </span>
                  <div className={cn("flex max-w-[75%] flex-col", isMine ? "items-end" : "items-start")}>
                    {!isGrouped && (
                      <p className={cn("mb-1 px-1 text-xs font-medium text-text-secondary", isMine && "text-right")}>
                        {isAdministration ? t("administration") : personName(submitter, t("unknownPerson"))}
                      </p>
                    )}
                    <div
                      className={cn(
                        "rounded-2xl px-4 py-2.5 text-sm shadow-[0_1px_2px_rgba(43,43,41,0.06)]",
                        isMine
                          ? "rounded-br-sm bg-brand-500 text-white"
                          : "rounded-bl-sm bg-secondary-50 text-text-primary ring-1 ring-secondary-500/15"
                      )}
                    >
                      {message.message}
                    </div>
                    <p className={cn("mt-1 px-1 text-[11px] font-normal text-text-secondary", isMine && "text-right")}>
                      {format.dateTime(new Date(message.createdAt), { timeStyle: "short" })}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {canReply && (
          <div className="border-t border-border/60 p-5">
            <DynamicForm
              key={replyResetKey}
              fields={replyFields}
              schema={replySchema}
              onSubmit={handleReply}
              translateError={(message) => t(`replyForm.validation.${message}`)}
              submitLabel={t("replyForm.submit")}
              submittingLabel={t("replyForm.submitting")}
              pending={isPending}
              formError={replyError}
              className="flex items-end gap-3"
              submitButtonProps={{ className: "mt-0 w-auto shrink-0" }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
