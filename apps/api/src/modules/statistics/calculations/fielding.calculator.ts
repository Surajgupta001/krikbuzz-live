export interface FieldingBall {
    id?: string;
    isWicket: boolean;
    wicketType?: string | null;
    fielderId?: string | null;
}

export interface FieldingStatistics {
    catches: number;
    runOuts: number;
    stumpings: number;
    totalDismissals: number;
}

export function calculateFieldingStatistics(
    balls: FieldingBall[],
    playerId: string,
): FieldingStatistics {
    const seenBallIds = new Set<string>();
    let catches = 0;
    let runOuts = 0;
    let stumpings = 0;

    for (let index = 0; index < balls.length; index += 1) {
        const ball = balls[index];
        if (!ball || ball.fielderId !== playerId || !ball.isWicket) {
            continue;
        }

        const key = ball.id ?? `index:${index}`;
        if (seenBallIds.has(key)) continue;
        seenBallIds.add(key);

        switch (ball.wicketType) {
            case "CAUGHT":
                catches += 1;
                break;
            case "RUN_OUT":
                runOuts += 1;
                break;
            case "STUMPED":
                stumpings += 1;
                break;
            default:
                break;
        }
    }

    return {
        catches,
        runOuts,
        stumpings,
        totalDismissals: catches + runOuts + stumpings,
    };
}
