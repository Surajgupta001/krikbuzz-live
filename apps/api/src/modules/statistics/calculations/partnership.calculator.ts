export interface PartnershipBall {
    id: string;
    seq: number;
    over: number;
    ballInOver: number;
    strikerId: string | null;
    nonStrikerId: string | null;
    batterRuns: number;
    totalRuns: number;
    isLegal: boolean;
    isWicket: boolean;
    wicketType?: string | null;
    dismissedPlayerId?: string | null;
    bowlerId?: string | null;
    fielderId?: string | null;
}

export interface PartnershipDismissal {
    wicketType: string | null;
    dismissedPlayerId: string | null;
    bowlerId: string | null;
    fielderId: string | null;
    ballId: string;
}

export interface PartnershipSummary {
    partnershipNumber: number;
    batterIds: [string | null, string | null];
    runs: number;
    balls: number;
    deliveries: number;
    startScore: number;
    endScore: number;
    startOver: string | null;
    endOver: string | null;
    isUnbroken: boolean;
    dismissal: PartnershipDismissal | null;
}

export function formatDelivery(ball: {
    over: number;
    ballInOver: number;
}): string {
    return `${ball.over}.${ball.ballInOver}`;
}

export function calculatePartnerships(
    inputBalls: PartnershipBall[],
): PartnershipSummary[] {
    const balls = [...inputBalls].sort((a, b) => a.seq - b.seq);
    if (balls.length === 0) return [];

    const partnerships: PartnershipSummary[] = [];
    let cumulativeRuns = 0;

    let current: PartnershipSummary | null = null;
    let partnershipNumber = 1;

    const createPartnership = (
        ball: PartnershipBall,
    ): PartnershipSummary => ({
        partnershipNumber,
        batterIds: [ball.strikerId, ball.nonStrikerId],
        runs: 0,
        balls: 0,
        deliveries: 0,
        startScore: cumulativeRuns,
        endScore: cumulativeRuns,
        startOver: formatDelivery(ball),
        endOver: formatDelivery(ball),
        isUnbroken: true,
        dismissal: null,
    });

    for (const ball of balls) {
        if (!current) {
            current = createPartnership(ball);
        }

        current.runs += ball.totalRuns;
        current.deliveries += 1;
        if (ball.isLegal) current.balls += 1;
        cumulativeRuns += ball.totalRuns;
        current.endScore = cumulativeRuns;
        current.endOver = formatDelivery(ball);

        if (ball.isWicket) {
            current.isUnbroken = false;
            current.dismissal = {
                wicketType: ball.wicketType ?? null,
                dismissedPlayerId: ball.dismissedPlayerId ?? null,
                bowlerId: ball.bowlerId ?? null,
                fielderId: ball.fielderId ?? null,
                ballId: ball.id,
            };
            partnerships.push(current);
            current = null;
            partnershipNumber += 1;
        }
    }

    if (current) {
        partnerships.push(current);
    }

    return partnerships;
}
