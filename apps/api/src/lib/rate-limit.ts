interface RateLimitBucket {
    count: number;
    resetAt: number;
}

const buckets = new Map<string, RateLimitBucket>();

export interface RateLimitResult {
    allowed: boolean;
    limit: number;
    remaining: number;
    retryAfterSeconds: number;
}

function pruneExpired(now: number) {
    if (buckets.size < 10000) return;

    for (const [key, bucket] of buckets) {
        if (bucket.resetAt <= now) {
            buckets.delete(key);
        }
    }
}

export function consumeRateLimit(
    key: string,
    limit: number,
    windowMs: number,
): RateLimitResult {
    const now = Date.now();
    pruneExpired(now);

    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
        bucket = { count: 0, resetAt: now + windowMs };
        buckets.set(key, bucket);
    }

    if (bucket.count >= limit) {
        return {
            allowed: false,
            limit,
            remaining: 0,
            retryAfterSeconds: Math.max(
                1,
                Math.ceil((bucket.resetAt - now) / 1000),
            ),
        };
    }

    bucket.count += 1;

    return {
        allowed: true,
        limit,
        remaining: limit - bucket.count,
        retryAfterSeconds: 0,
    };
}

export function resetRateLimit(prefix?: string) {
    if (!prefix) {
        buckets.clear();
        return;
    }

    for (const key of buckets.keys()) {
        if (key.startsWith(prefix)) {
            buckets.delete(key);
        }
    }
}
