"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download, Loader2, RefreshCw, X } from "lucide-react";
import { cancelOrder, reorderAction } from "@/app/(auth)/actions/dashboard-actions";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";

export default function OrderActions({
  orderId,
  canCancel,
  hasInvoice,
}: {
  orderId: string;
  canCancel: boolean;
  hasInvoice: boolean;
}) {
  const router = useRouter();
  const [pendingAction, setPendingAction] = useState<"cancel" | "reorder" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleCancel = async () => {
    setPendingAction("cancel");
    setError(null);
    try {
      const response = await cancelOrder(orderId);
      if (response.ok) {
        router.refresh();
      } else {
        setError(response.error);
      }
    } finally {
      setPendingAction(null);
    }
  };

  const handleReorder = async () => {
    setPendingAction("reorder");
    setError(null);
    try {
      const response = await reorderAction(orderId);
      if (response.ok) {
        router.push(response.data.cartUrl);
      } else {
        setError(response.error);
      }
    } finally {
      setPendingAction(null);
    }
  };

  return (
    <div className="space-y-3">
      {error ? (
        <div className="rounded-[8px] border border-danger/20 bg-danger-pale px-3 py-2 text-[13px] text-danger" role="alert">
          {error}
        </div>
      ) : null}
      {hasInvoice ? (
        <Link
          href={`/account/orders/${orderId}/invoice`}
          className="flex items-center justify-center gap-2 rounded-[6px] border border-line bg-white px-4 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-tile"
        >
          <Download className="h-4 w-4" />
          View invoice
        </Link>
      ) : null}
      {canCancel ? (
        <ConfirmDialog
          trigger={
            <button
              type="button"
              disabled={pendingAction !== null}
              className="flex w-full items-center justify-center gap-2 rounded-[6px] border border-danger/30 bg-danger-pale px-4 py-2.5 text-sm font-medium text-danger transition-colors hover:bg-danger/10 disabled:opacity-50"
            >
              <X className="h-4 w-4" />
              Cancel order
            </button>
          }
          title="Cancel this order?"
          description="Reserved stock will be released. This cannot be undone."
          confirmLabel="Cancel order"
          pending={pendingAction === "cancel"}
          onConfirm={() => void handleCancel()}
        />
      ) : null}
      <button
        type="button"
        onClick={() => void handleReorder()}
        disabled={pendingAction !== null}
        className="flex w-full items-center justify-center gap-2 rounded-[6px] border border-line bg-white px-4 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-tile disabled:opacity-50"
      >
        {pendingAction === "reorder" ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
        Buy again
      </button>
    </div>
  );
}
