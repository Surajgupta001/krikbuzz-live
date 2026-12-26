import type { Request, Response, NextFunction } from "express";

import type { ChatActor } from "./chat.types.js";
import {
    chatHistoryQuerySchema,
    chatMatchParamsSchema,
    chatMessageParamsSchema,
    chatReportParamsSchema,
    chatReportsQuerySchema,
    deleteChatMessageSchema,
    reportChatMessageSchema,
    sendChatMessageSchema,
    updateChatReportSchema,
} from "./chat.schema.js";
import {
    createChatMessage,
    deleteChatMessage,
    listChatMessages,
    listChatReports,
    reportChatMessage,
    updateChatReport,
} from "./chat.service.js";

function getActor(res: Response): ChatActor {
    const auth = res.locals.auth as ChatActor | undefined;

    if (!auth) {
        throw new Error("Authenticated user is required");
    }

    return auth;
}

export async function listChatMessagesController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const { matchId } = chatMatchParamsSchema.parse(req.params);
        const query = chatHistoryQuerySchema.parse(req.query);
        const result = await listChatMessages(matchId, query);

        res.status(200).json({
            success: true,
            data: result.data,
            messages: result.data,
            pagination: result.pagination,
        });
    } catch (error) {
        next(error);
    }
}

export async function createChatMessageController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const { matchId } = chatMatchParamsSchema.parse(req.params);
        const input = sendChatMessageSchema.parse(req.body);
        const message = await createChatMessage(
            getActor(res).userId,
            matchId,
            input,
        );

        res.status(201).json({
            success: true,
            message: "Chat message sent successfully",
            data: message,
            chatMessage: message,
        });
    } catch (error) {
        next(error);
    }
}

export async function deleteChatMessageController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const { messageId } = chatMessageParamsSchema.parse(req.params);
        const input = deleteChatMessageSchema.parse(req.body ?? {});
        const result = await deleteChatMessage(
            getActor(res),
            messageId,
            input,
        );

        res.status(200).json({
            success: true,
            message: "Chat message deleted successfully",
            data: result,
        });
    } catch (error) {
        next(error);
    }
}

export async function reportChatMessageController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const { messageId } = chatMessageParamsSchema.parse(req.params);
        const input = reportChatMessageSchema.parse(req.body);
        const report = await reportChatMessage(
            getActor(res).userId,
            messageId,
            input,
        );

        res.status(201).json({
            success: true,
            message: "Chat message reported successfully",
            report,
        });
    } catch (error) {
        next(error);
    }
}

export async function listChatReportsController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const { matchId } = chatMatchParamsSchema.parse(req.params);
        const query = chatReportsQuerySchema.parse(req.query);
        const result = await listChatReports(getActor(res), matchId, query);

        res.status(200).json({
            success: true,
            data: result.data,
            reports: result.data,
            pagination: result.pagination,
        });
    } catch (error) {
        next(error);
    }
}

export async function updateChatReportController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const { reportId } = chatReportParamsSchema.parse(req.params);
        const input = updateChatReportSchema.parse(req.body ?? {});
        const report = await updateChatReport(
            getActor(res),
            reportId,
            input,
        );

        res.status(200).json({
            success: true,
            message: "Chat report updated successfully",
            data: report,
            report,
        });
    } catch (error) {
        next(error);
    }
}

export async function dismissChatReportController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const { reportId } = chatReportParamsSchema.parse(req.params);
        const input = updateChatReportSchema.parse({
            ...(typeof req.body === "object" && req.body !== null
                ? req.body
                : {}),
            status: "DISMISSED",
        });
        const report = await updateChatReport(
            getActor(res),
            reportId,
            input,
        );

        res.status(200).json({
            success: true,
            message: "Chat report dismissed successfully",
            data: report,
            report,
        });
    } catch (error) {
        next(error);
    }
}
