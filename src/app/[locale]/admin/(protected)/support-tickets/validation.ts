import { z } from "zod";

export const createTicketSchema = z.object({
  ticketType: z.enum([ "request", "complaint", "claim", "suggestion", "compliment" ], { message: "required" }),
  subject: z.string({ message: "required" }).min(1, "required"),
  description: z.string({ message: "required" }).min(1, "required"),
});

export type CreateTicketFormValues = z.infer<typeof createTicketSchema>;

export const replySchema = z.object({
  message: z.string({ message: "required" }).min(1, "required"),
});

export type ReplyFormValues = z.infer<typeof replySchema>;
