"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, XCircle, Trash2 } from "lucide-react";
import {
  cancelPurchaseOrderAction,
  deletePurchaseOrderAction,
  receivePurchaseOrderAction,
} from "@/app/(admin)/admin/(dashboard)/purchasing/actions";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { useToast } from "@/components/admin/ToastProvider";

export function PurchaseOrderActions({
  orderId,
  orderNumber,
  status,
}: {
  orderId: string;
  orderNumber: string;
  status: "ordered" | "received" | "cancelled";
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();

  if (status === "received") {
    return (
      <p className="text-[12px] text-admin-muted">
        Stock has been added for every line on this purchase order.
      </p>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {status === "ordered" ? (
        <>
          <ConfirmDialog
            trigger={
              <button
                type="button"
                disabled={pending}
                className="inline-flex h-9 items-center gap-1.5 rounded-[6px] bg-navy px-3.5 text-[13px] font-medium text-white hover:bg-navy-deep disabled:opacity-60"
              >
                <CheckCircle2 className="h-4 w-4" />
                Mark received
              </button>
            }
            title={`Receive ${orderNumber}`}
            description="Every line quantity will be added to product stock and recorded in stock history. This cannot be undone."
            confirmLabel="Receive stock"
            pending={pending}
            onConfirm={() =>
              startTransition(async () => {
                const result = await receivePurchaseOrderAction({ id: orderId });
                if (!result.ok) {
                  toast(result.error, "error");
                  return;
                }
                toast(`Received ${result.data.orderNumber}.`);
                router.refresh();
              })
            }
          />
          <ConfirmDialog
            trigger={
              <button
                type="button"
                disabled={pending}
                className="inline-flex h-9 items-center gap-1.5 rounded-[6px] border border-admin-line bg-white px-3.5 text-[13px] font-medium text-ink hover:bg-tile disabled:opacity-60"
              >
                <XCircle className="h-4 w-4" />
                Cancel order
              </button>
            }
            title={`Cancel ${orderNumber}`}
            description="The purchase order stays on file as cancelled and will not affect stock."
            confirmLabel="Cancel order"
            pending={pending}
            onConfirm={() =>
              startTransition(async () => {
                const result = await cancelPurchaseOrderAction({ id: orderId });
                if (!result.ok) {
                  toast(result.error, "error");
                  return;
                }
                toast("Purchase order cancelled.");
                router.refresh();
              })
            }
          />
        </>
      ) : null}
      <ConfirmDialog
          trigger={
            <button
              type="button"
              disabled={pending}
              className="inline-flex h-9 items-center gap-1.5 rounded-[6px] border border-danger/30 bg-white px-3.5 text-[13px] font-medium text-danger hover:bg-danger-pale disabled:opacity-60"
            >
              <Trash2 className="h-4 w-4" />
              Delete
            </button>
          }
          title={`Delete ${orderNumber}`}
          description="The purchase order will be permanently removed. Received orders cannot be deleted."
          confirmLabel="Delete"
          pending={pending}
          onConfirm={() =>
            startTransition(async () => {
              const result = await deletePurchaseOrderAction({ id: orderId });
              if (!result.ok) {
                toast(result.error, "error");
                return;
              }
              toast("Purchase order deleted.");
              router.push("/admin/purchase-orders");
              router.refresh();
            })
          }
        />
    </div>
  );
}
