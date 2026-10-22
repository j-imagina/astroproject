"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { useTranslations, useFormatter } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Icon } from "@/components/ui/icon";
import { getMessageNotificationsAction, type MessageNotification } from "./support-tickets/actions";

const MAX_NOTIFICATIONS = 20;
// First fetch on mount has no prior watermark to work from — look back this
// far so there's meaningful history to show, without dumping an unbounded
// backlog (the endpoint also caps at 500 rows server-side either way).
const INITIAL_LOOKBACK_MS = 24 * 60 * 60 * 1000;
// Runs alongside the SSE connection at all times, not just when it fails to
// connect — a stream can look perfectly "open" from the browser's side
// (readyState never leaves OPEN, no error ever fires) while silently
// delivering nothing: a migration not yet applied on the Supabase side, the
// server's realtime subscription dying without closing client connections,
// a payload shape neither side actually agreed on, etc. None of those trip
// EventSource's error handling, so without this, that failure mode would go
// completely unnoticed instead of just degrading to "as fresh as the last
// safety poll." A header badge doesn't need near-instant freshness the way
// an open chat thread does, so this stays well spaced out.
const SAFETY_POLL_INTERVAL_MS = 30000;

function storageKey(userId: string): string {
  return `habitapp:notifications:lastSeenAt:${userId}`;
}

/**
 * Notifications currently only ever come from PQRS replies — payments,
 * reservations, etc. have no live event source yet (their modules aren't
 * built), so wire those in here once they exist rather than faking data
 * for them. The `type` field on each pushed event is what future kinds
 * switch on.
 */
export function NotificationsBell({ userId }: { userId?: string }) {
  const t = useTranslations("AdminPage");
  const format = useFormatter();
  const [ open, setOpen ] = useState(false);
  const [ notifications, setNotifications ] = useState<MessageNotification[]>([]);
  const [ lastSeenAt, setLastSeenAt ] = useState<string | null>(() => {
    if (typeof window === "undefined" || !userId) return null;
    try {
      return window.localStorage.getItem(storageKey(userId));
    } catch {
      return null;
    }
  });
  const containerRef = useRef<HTMLDivElement>(null);
  const initialSince = useMemo(() => {
    const now = new Date();
    return new Date(now.getTime() - INITIAL_LOOKBACK_MS).toISOString();
  }, []);
  const lastFetchedAtRef = useRef<string>(initialSince);

  // Push when it's working (one persistent connection to /api/notifications/
  // stream — a same-origin Next.js route proxying the Express SSE endpoint,
  // since the browser can't reach that backend directly), backed by a
  // low-frequency safety poll that runs the whole time regardless of
  // whether the stream looks connected — see SAFETY_POLL_INTERVAL_MS for
  // why "looks connected" isn't the same as "is actually delivering."
  useEffect(() => {
    if (!userId) return;

    let cancelled = false;

    const mergeIn = (items: MessageNotification[]) => {
      if (items.length === 0) return;
      setNotifications((prev) => {
        const merged = [ ...items, ...prev.filter((item) => !items.some((next) => next.id === item.id)) ];
        return merged.slice(0, MAX_NOTIFICATIONS);
      });
    };

    const safetyPoll = async () => {
      if (document.visibilityState === "hidden") return;
      const since = lastFetchedAtRef.current;
      const newItems = await getMessageNotificationsAction(since);
      if (cancelled) return;
      lastFetchedAtRef.current = new Date().toISOString();
      mergeIn(newItems);
    };

    safetyPoll();
    const safetyInterval = setInterval(safetyPoll, SAFETY_POLL_INTERVAL_MS);

    const handleVisibility = () => {
      if (document.visibilityState === "visible") safetyPoll();
    };
    document.addEventListener("visibilitychange", handleVisibility);

    const source = new EventSource("/api/notifications/stream");

    source.addEventListener("notification", (event) => {
      try {
        const payload = JSON.parse((event as MessageEvent<string>).data);
        if (payload?.type === "support_message") {
          mergeIn([
            {
              id: payload.id,
              ticketId: payload.ticketId,
              subject: payload.subject ?? "",
              message: payload.message ?? "",
              createdAt: payload.createdAt,
            },
          ]);
        }
      } catch {
        // Malformed event — ignore it rather than crash the stream handler.
      }
    });

    return () => {
      cancelled = true;
      source.close();
      clearInterval(safetyInterval);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [ userId ]);

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [ open ]);

  const unreadCount = notifications.filter((n) => !lastSeenAt || n.createdAt > lastSeenAt).length;

  const toggleOpen = () => {
    setOpen((wasOpen) => {
      const next = !wasOpen;
      if (next && userId) {
        const now = new Date().toISOString();
        setLastSeenAt(now);
        try {
          window.localStorage.setItem(storageKey(userId), now);
        } catch {
          // Storage can be unavailable (private mode, blocked) — the badge
          // just won't persist across reloads, nothing else depends on it.
        }
      }
      return next;
    });
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={toggleOpen}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t("notifications.title")}
        className="relative flex h-11 w-11 items-center justify-center rounded-full border border-border/80 bg-surface-0 text-brand-900 transition-colors hover:border-brand-200 hover:bg-brand-50"
      >
        <motion.span
          animate={
            unreadCount > 0 && !open
              ? { rotate: [ 0, -15, 12, -8, 5, 0 ] }
              : { rotate: 0 }
          }
          transition={
            unreadCount > 0 && !open
              ? { duration: 0.6, repeat: Infinity, repeatDelay: 4, ease: "easeInOut" }
              : { duration: 0.15 }
          }
          className="flex items-center justify-center"
        >
          <Icon name="bell" size={20} strokeWidth={1.75} />
        </motion.span>
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#e0567a] px-1 text-[11px] font-semibold text-white ring-2 ring-surface-0">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.15, ease: [ 0.22, 1, 0.36, 1 ] }}
            role="menu"
            className="absolute right-0 z-30 mt-2 w-80 overflow-hidden rounded-element bg-surface-0 shadow-[0_12px_28px_rgba(43,43,41,0.14)]"
          >
            <div className="flex items-center justify-between border-b border-border/60 px-4 py-3">
              <h2 className="font-heading text-sm font-bold text-text-primary">
                {t("notifications.title")}
              </h2>
              {unreadCount > 0 && (
                <span className="rounded-pill bg-secondary-50 px-2 py-0.5 text-[11px] font-medium text-secondary-700">
                  {t("notifications.unread", { count: unreadCount })}
                </span>
              )}
            </div>

            {notifications.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm font-normal text-text-secondary">
                {t("notifications.empty")}
              </p>
            ) : (
              <ul className="flex max-h-80 flex-col overflow-y-auto py-1.5">
                {notifications.map((notification) => {
                  const isUnread = !lastSeenAt || notification.createdAt > lastSeenAt;
                  return (
                    <li key={notification.id}>
                      <Link
                        href={`/admin/support-tickets/${notification.ticketId}`}
                        onClick={() => setOpen(false)}
                        className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors duration-150 hover:bg-surface-1"
                      >
                        <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700 ring-1 ring-border/60">
                          <Icon name="message-square-warning" size={16} strokeWidth={1.75} />
                          {isUnread && (
                            <span className="absolute top-0 right-0 h-2 w-2 rounded-full bg-secondary-500 ring-2 ring-surface-0" />
                          )}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-text-primary">
                            {notification.subject || t("notifications.events.pqrsMessage")}
                          </p>
                          <p className="truncate text-xs font-normal text-text-secondary">
                            {notification.message}
                          </p>
                        </div>
                        <span className="shrink-0 text-xs font-normal text-text-secondary">
                          {format.relativeTime(new Date(notification.createdAt))}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
