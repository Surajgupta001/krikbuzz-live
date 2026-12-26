import { z } from "zod";

import { ChatReportStatus } from "../../generated/prisma/client.js";

export const chatMatchParamsSchema = z.object({
    matchId: z.string().uuid(),
});

export const chatMessageParamsSchema = z.object({
    messageId: z.string().uuid(),
});

export const chatReportParamsSchema = z.object({
    reportId: z.string().uuid(),
});

export const updateChatReportSchema = z
    .object({
        status: z.enum(["RESOLVED", "DISMISSED"]).optional(),
        resolutionNote: z.string().trim().min(1).max(500).optional(),
        note: z.string().trim().min(1).max(500).optional(),
    })
    .transform((value) => ({
        status: value.status ?? "RESOLVED",
        resolutionNote: value.resolutionNote ?? value.note,
    }));

export const sendChatMessageSchema = z.object({
    text: z.string().trim().min(1).max(500),
});

export const deleteChatMessageSchema = z.object({
    reason: z.string().trim().min(1).max(300).optional(),
});

export const reportChatMessageSchema = z.object({
    reason: z.string().trim().min(2).max(500),
});

export const chatHistoryQuerySchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(50),
    order: z.enum(["asc", "desc"]).default("asc"),
});

export const chatReportsQuerySchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    status: z.enum(ChatReportStatus).optional(),
});

export type SendChatMessageInput = z.infer<typeof sendChatMessageSchema>;
export type DeleteChatMessageInput = z.infer<
    typeof deleteChatMessageSchema
>;
export type ReportChatMessageInput = z.infer<
    typeof reportChatMessageSchema
>;
export type UpdateChatReportInput = z.infer<
    typeof updateChatReportSchema
>;
export type ChatHistoryQuery = z.infer<typeof chatHistoryQuerySchema>;
export type ChatReportsQuery = z.infer<typeof chatReportsQuerySchema>;
