"use client";

import { createPortal } from "react-dom";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { Archive, Globe, GlobeLock, Loader2, Trash2, X } from "lucide-react";
import { SPRING_SNAPPY, SPRING_SOFT } from "@/lib/motion";
import { useMounted } from "@/lib/use-mounted";
import type { StockRow } from "@/lib/admin/stock";

const MAX_THUMBS = 4;

const actionButton =
  "inline-flex h-8 items-center gap-1.5 rounded-[5px] border border-white/15 bg-white/10 px-2.5 text-[12px] font-medium text-white transition-colors hover:bg-white/20 disabled:opacity-50";

/**
 * Floating batch-action dock shown when one or more stock rows are selected.
 * Selected items stack as overlapping product tiles with a count badge, and
 * the batch actions slide/fade in with spring transitions.
 */
export function StockSelectionDock({
  selectedRows,
  selectedCount,
  pending,
  onPublish,
  onDraft,
  onArchive,
  onDelete,
  onClear,
}: {
  selectedRows: StockRow[];
  selectedCount: number;
  pending: boolean;
  onPublish: () => void;
  onDraft: () => void;
  onArchive: () => void;
  onDelete: () => void;
  onClear: () => void;
}) {
  const mounted = useMounted();

  if (!mounted) return null;

  const visible = selectedRows.slice(0, MAX_THUMBS);
  const overflow = Math.max(0, selectedCount - visible.length);
  const canPublish = selectedRows.some((row) => row.publishStatus !== "active");
  const canDraft = selectedRows.some((row) => row.publishStatus !== "draft");
  const canArchive = selectedRows.some((row) => row.publishStatus !== "archived");

  return createPortal(
    <AnimatePresence>
      {selectedCount > 0 ? (
        <motion.div
          initial={{ y: 70, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 70, opacity: 0 }}
          transition={SPRING_SOFT}
          className="fixed inset-x-3 bottom-4 z-[70] mx-auto flex max-w-[860px] flex-wrap items-center gap-2 rounded-[10px] border border-white/10 bg-navy px-3 py-2.5 text-white shadow-[0_20px_50px_rgba(7,21,39,0.38)] sm:inset-x-auto sm:left-1/2 sm:w-max sm:-translate-x-1/2"
          role="region"
          aria-label="Selected stock batch actions"
        >
          <div className="flex items-center">
            <div className="flex -space-x-2">
              <AnimatePresence initial={false}>
                {visible.map((row) => (
                  <motion.span
                    key={row.id}
                    layout
                    initial={{ scale: 0.6, opacity: 0, x: -8 }}
                    animate={{ scale: 1, opacity: 1, x: 0 }}
                    exit={{ scale: 0.6, opacity: 0, x: -8 }}
                    transition={SPRING_SNAPPY}
                    title={row.name}
                    className={`relative flex h-9 w-9 items-center justify-center overflow-hidden rounded-[6px] border-2 border-navy text-[11px] font-semibold text-white shadow-sm ${
                      row.publishStatus === "active"
                        ? "bg-success"
                        : row.publishStatus === "draft"
                          ? "bg-amber-deep"
                          : "bg-admin-muted"
                    }`}
                  >
                    {row.image ? (
                      <Image
                        src={row.image}
                        alt=""
                        fill
                        sizes="36px"
                        className="object-cover"
                      />
                    ) : (
                      (row.name.trim().charAt(0) || row.sku.charAt(0) || "?").toUpperCase()
                    )}
                  </motion.span>
                ))}
              </AnimatePresence>
              {overflow > 0 ? (
                <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-navy bg-white/15 text-[10px] font-semibold text-white">
                  +{overflow}
                </span>
              ) : null}
            </div>
            <motion.span
              key={selectedCount}
              initial={{ scale: 0.85 }}
              animate={{ scale: 1 }}
              transition={SPRING_SNAPPY}
              className="ml-2 rounded-full bg-amber px-2 py-0.5 text-[11px] font-bold text-navy"
            >
              {selectedCount} selected
            </motion.span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:ml-1 sm:border-l sm:border-white/15 sm:pl-2">
            {canPublish ? (
              <button type="button" onClick={onPublish} disabled={pending} className={actionButton}>
                <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                Publish
              </button>
            ) : null}
            {canDraft ? (
              <button type="button" onClick={onDraft} disabled={pending} className={actionButton}>
                <GlobeLock className="h-3.5 w-3.5" aria-hidden="true" />
                Stock only
              </button>
            ) : null}
            {canArchive ? (
              <button type="button" onClick={onArchive} disabled={pending} className={actionButton}>
                <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                Archive
              </button>
            ) : null}
            <button
              type="button"
              onClick={onDelete}
              disabled={pending}
              className={`${actionButton} border-danger/40 bg-danger/20 text-red-100 hover:bg-danger/35`}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Delete
            </button>
            {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : null}
            <button
              type="button"
              onClick={onClear}
              aria-label="Clear selection"
              className="inline-flex h-8 w-8 items-center justify-center rounded-[5px] text-white/70 transition-colors hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}
