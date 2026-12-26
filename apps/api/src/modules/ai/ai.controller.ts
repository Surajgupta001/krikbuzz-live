import type { Request, Response, NextFunction } from "express";

import type { Role } from "../../generated/prisma/client.js";
import {
    aiConversationParamsSchema,
    aiMatchBallParamsSchema,
    aiMatchInningsParamsSchema,
    aiMatchParamsSchema,
    aiPaginationQuerySchema,
    askMatchSchema,
    commentaryListQuerySchema,
    conversationListQuerySchema,
    createConversationSchema,
    generateOptionsSchema,
    generationQuerySchema,
} from "./ai.schema.js";
import {
    askMatch,
    createConversation,
    deleteConversation,
    getConversationMessages,
    listConversations,
} from "./services/ask-match.service.js";
import {
    generateBallCommentary,
    getMatchCommentary,
} from "./services/commentary.service.js";
import {
    generateInningsSummary,
    getInningsSummary,
} from "./services/innings-summary.service.js";
import {
    generateMatchInsights,
    getMatchInsights,
} from "./services/match-insights.service.js";

interface AuthActor {
    userId: string;
    role: Role;
}

function getAuthActor(res: Response): AuthActor {
    const auth = res.locals.auth as AuthActor | undefined;
    if (!auth) {
        throw new Error("Authenticated user is required");
    }
    return auth;
}

function getOptionalUserId(res: Response): string | null {
    const auth = res.locals.auth as AuthActor | undefined;
    return auth?.userId ?? null;
}

function resolveForce(
    body: { force?: boolean; regenerate?: boolean } | undefined,
    query?: { force?: boolean; regenerate?: boolean },
) {
    return Boolean(
        body?.force ??
            body?.regenerate ??
            query?.force ??
            query?.regenerate ??
            false,
    );
}

export async function listCommentaryController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const { matchId } = aiMatchParamsSchema.parse(req.params);
        const query = commentaryListQuerySchema.parse(req.query);
        const data = await getMatchCommentary({ matchId, ...query });
        res.status(200).json({ success: true, data, ...data });
    } catch (error) {
        next(error);
    }
}

export async function generateCommentaryController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const { matchId, ballId } = aiMatchBallParamsSchema.parse(req.params);
        const input = generateOptionsSchema.parse(req.body ?? {});
        const result = await generateBallCommentary(matchId, ballId, {
            force: resolveForce(input),
            requestedBy: getAuthActor(res).userId,
            trigger: "manual",
        });
        const data = {
            ...result,
            matchId,
            message: result.generated
                ? "AI commentary generated successfully"
                : "Existing AI commentary returned",
        };
        res.status(200).json({
            success: true,
            data,
            ...data,
        });
    } catch (error) {
        next(error);
    }
}

export async function askMatchController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const { matchId } = aiMatchParamsSchema.parse(req.params);
        const input = askMatchSchema.parse(req.body);
        const data = await askMatch(
            getAuthActor(res).userId,
            matchId,
            input,
        );
        res.status(200).json({ success: true, data, ...data });
    } catch (error) {
        next(error);
    }
}

export async function listConversationsController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const { matchId } = aiMatchParamsSchema.parse(req.params);
        const query = conversationListQuerySchema.parse(req.query);
        const data = await listConversations(
            getAuthActor(res).userId,
            matchId,
            query,
        );
        res.status(200).json({ success: true, data, ...data });
    } catch (error) {
        next(error);
    }
}

export async function createConversationController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const { matchId } = aiMatchParamsSchema.parse(req.params);
        const input = createConversationSchema.parse(req.body ?? {});
        const conversation = await createConversation(
            getAuthActor(res).userId,
            matchId,
            input,
        );
        res.status(201).json({
            success: true,
            message: "Conversation created successfully",
            conversation,
            data: conversation,
        });
    } catch (error) {
        next(error);
    }
}

export async function getConversationController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const { conversationId } = aiConversationParamsSchema.parse(req.params);
        const query = aiPaginationQuerySchema.parse(req.query);
        const data = await getConversationMessages(
            getAuthActor(res).userId,
            conversationId,
            query,
        );
        res.status(200).json({
            success: true,
            data: data.messages,
            ...data,
        });
    } catch (error) {
        next(error);
    }
}

export async function deleteConversationController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const { conversationId } = aiConversationParamsSchema.parse(req.params);
        const data = await deleteConversation(
            getAuthActor(res).userId,
            conversationId,
        );
        res.status(200).json({ success: true, data, ...data });
    } catch (error) {
        next(error);
    }
}

export async function getInningsSummaryController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const { matchId, inningsId } = aiMatchInningsParamsSchema.parse(
            req.params,
        );
        const query = generationQuerySchema.parse(req.query);
        const data = await getInningsSummary(matchId, inningsId, {
            force: resolveForce(undefined, query),
            requestedBy: getOptionalUserId(res),
        });
        res.status(200).json({ success: true, data, ...data });
    } catch (error) {
        next(error);
    }
}

export async function generateInningsSummaryController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const { matchId, inningsId } = aiMatchInningsParamsSchema.parse(
            req.params,
        );
        const input = generateOptionsSchema.parse(req.body ?? {});
        const data = await generateInningsSummary(matchId, inningsId, {
            force: resolveForce(input),
            requestedBy: getAuthActor(res).userId,
        });
        res.status(200).json({
            success: true,
            message: data.generated
                ? "Innings summary generated successfully"
                : "Existing innings summary returned",
            data,
            ...data,
        });
    } catch (error) {
        next(error);
    }
}

export async function getMatchInsightsController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const { matchId } = aiMatchParamsSchema.parse(req.params);
        const query = generationQuerySchema.parse(req.query);
        const data = await getMatchInsights(matchId, {
            force: resolveForce(undefined, query),
            requestedBy: getOptionalUserId(res),
        });
        res.status(200).json({ success: true, data, ...data });
    } catch (error) {
        next(error);
    }
}

export async function generateMatchInsightsController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const { matchId } = aiMatchParamsSchema.parse(req.params);
        const input = generateOptionsSchema.parse(req.body ?? {});
        const data = await generateMatchInsights(matchId, {
            force: resolveForce(input),
            requestedBy: getAuthActor(res).userId,
        });
        res.status(200).json({
            success: true,
            message: data.generated
                ? "Match insights generated successfully"
                : "Existing match insights returned",
            data,
            ...data,
        });
    } catch (error) {
        next(error);
    }
}
