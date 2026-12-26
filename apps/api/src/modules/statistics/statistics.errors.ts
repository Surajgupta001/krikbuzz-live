export class StatisticsError extends Error {
    statusCode: number;
    code: string;

    constructor(message: string, statusCode: number, code: string) {
        super(message);
        this.name = "StatisticsError";
        this.statusCode = statusCode;
        this.code = code;
    }
}
