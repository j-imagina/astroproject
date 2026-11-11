import { z } from "zod";

/** A place residents can pay into. The account number must have at least four characters. */
export const collectionAccountSchema = z.object({
  kind: z.enum([ "bank_account", "digital_wallet", "other" ], { message: "required" }),
  name: z.string({ message: "required" }).trim().min(1, "required").max(80, "tooLong"),
  holderName: z.string({ message: "required" }).trim().min(1, "required").max(120, "tooLong"),
  accountNumber: z.string({ message: "required" }).trim().min(4, "accountTooShort").max(40, "tooLong"),
  instructions: z.string().trim().max(2000, "tooLong").optional(),
});

export type CollectionAccountFormValues = z.infer<typeof collectionAccountSchema>;
