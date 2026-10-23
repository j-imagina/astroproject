import type { InvoiceStatus } from "@/lib/auth/types";

/**
 * Kept out of billing-view.tsx: that file is a client component, and a server
 * component importing a plain value from it gets a client reference, not the array.
 */
export const INVOICE_STATUSES: InvoiceStatus[] = [ "pending", "overdue", "partial_payment", "paid", "voided" ];
