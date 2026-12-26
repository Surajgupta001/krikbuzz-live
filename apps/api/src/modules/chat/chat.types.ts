import type {
    ChatReportStatus,
    Prisma,
    Role,
} from "../../generated/prisma/client.js";

export interface ChatActor {
    userId: string;
    role: Role;
}

export interface ChatUserInfo {
    id: string;
    name: string;
    role: Role;
}

export type ChatMessageWithUser = Prisma.ChatMessageGetPayload<{
    include: {
        user: {
            select: {
                id: true;
                name: true;
                role: true;
            };
        };
    };
}>;

export interface ChatReportView {
    id: string;
    messageId: string;
    matchId: string;
    reason: string;
    status: ChatReportStatus;
    resolutionNote: string | null;
    createdAt: Date;
    updatedAt: Date;
    reviewedAt: Date | null;
    reviewedBy: { id: string; name: string } | null;
    reporter?: { id: string; name: string };
    message: {
        id: string;
        text: string;
        isDeleted: boolean;
        createdAt: Date;
        user: { id: string; name: string };
    };
}
