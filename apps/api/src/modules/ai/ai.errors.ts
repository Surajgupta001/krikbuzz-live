export class AIError extends Error {
    constructor(
        message: string,
        public statusCode: number,
        public code: string,
        public retryAfterSeconds?: number,
    ) {
        super(message);
        this.name = "AIError";
    }
}
