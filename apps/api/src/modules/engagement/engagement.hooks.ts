import { logger } from "../../lib/logger.js";
import { evaluateMatchPredictions } from "../predictions/predictions.service.js";
import {
    notifyInningsStarted,
    notifyMatchResult,
    notifyMatchStarted,
    notifyPlayerOfMatch,
    notifyWicketFallen,
} from "../notifications/notifications.service.js";

async function runSafely(label: string, task: () => Promise<unknown>) {
    try {
        return await task();
    } catch (error) {
        logger.error({ error }, `Engagement hook failed: ${label}`);
        return undefined;
    }
}

export function evaluatePredictionsAfterResult(matchId: string) {
    return runSafely("evaluate predictions", () =>
        evaluateMatchPredictions(matchId),
    );
}

export function notifyMatchStartedAfterCommit(matchId: string) {
    return runSafely("match started notification", () =>
        notifyMatchStarted(matchId),
    );
}

export function notifyInningsStartedAfterCommit(innings: {
    id: string;
    matchId: string;
    inningsNumber: number;
}) {
    return runSafely("innings started notification", () =>
        notifyInningsStarted(innings),
    );
}

export function notifyWicketAfterCommit(
    matchId: string,
    ball: {
        id: string;
        inningsId: string | null;
        dismissedPlayerId: string | null;
    },
) {
    return runSafely("wicket notification", () =>
        notifyWicketFallen(matchId, ball),
    );
}

export function notifyMatchResultAfterCommit(match: {
    id: string;
    title: string;
    resultType: string | null;
    resultSummary: string | null;
}) {
    return runSafely("match result notification", () =>
        notifyMatchResult(match),
    );
}

export function notifyPlayerOfMatchAfterCommit(
    matchId: string,
    player: { id: string; name: string },
) {
    return runSafely("player of the match notification", () =>
        notifyPlayerOfMatch(matchId, player),
    );
}
