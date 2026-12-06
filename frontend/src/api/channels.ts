import type {
    Message,
    GuestMessageCreation,
    AuthenticatedMessageCreation,
} from "../../../packages/shared/src/schema.ts";


export class ApiError extends Error {
    status: number;

    constructor(message: string, status: number) {
        super(message);
        this.status = status;
    }
}


export type Channel = {
    channelId: string;
    name: string;
    isLocked: boolean;
	createdBy?: string;
};

export type ChannelSummary = {
    overview: string;
    keyPoints: string[];
    decisions: string[];
    actionItems: {
        task: string;
        assignedTo: string | null;
    }[];
};

export type ChannelSummaryResponse = {
    channelId: string;
    messageCount: number;
    summary: ChannelSummary;
};

export async function getChannels(): Promise<Channel[]> {
    const response = await fetch('/api/channels');

    if (!response.ok) {
        throw new ApiError('Could not retrieve channels', response.status);
    }

    return response.json();
}

export async function createChannel(
    channel: { name: string; isLocked: boolean },
): Promise<Channel> {
    const response = await fetch("/api/channels", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify(channel),
    });

    if (!response.ok) {
        throw new ApiError("Could not create channel", response.status);
    }

    return response.json();
}

export async function deleteChannel(channelId: string): Promise<void> {
    const response = await fetch(`/api/channels/${channelId}`, {
        method: "DELETE",
        credentials: "include",
    });

    if (!response.ok) {
        const errorData = await response.json().catch(() => null);

        throw new ApiError(
            errorData?.message || "Could not delete channel",
            response.status,
        );
    }
}

export async function getChannelMessages(
	channelId: string,
): Promise<Message[]> {
    const response = await fetch(
		`/api/channels/${channelId}/messages`,
		{
			credentials: "include",
        }
    );

    if (!response.ok) {
        throw new ApiError('Could not retrieve channel messages', response.status);
    }

    return response.json();
}

export async function sendChannelMessage(
    channelId: string,
	message: GuestMessageCreation | AuthenticatedMessageCreation,
): Promise<Message> {
    const response = await fetch(
        `/api/channels/${channelId}/messages`,
        {
			method: 'POST',
            headers: {
                "Content-Type": "application/json",
            },
            credentials: "include",
            body: JSON.stringify(message)
        }
    );

    if (!response.ok) {
        throw new ApiError('Could not send message', response.status);
    }

    return response.json();
}

export async function summarizeChannel(
    channelId: string,
): Promise<ChannelSummaryResponse> {
    const response = await fetch(
        `/api/channels/${channelId}/summary`,
        {
            method: 'POST',
			credentials: "include",
        }
    );

    if (!response.ok) {
        const errorData = await response.json().catch(() => null);

        throw new ApiError(
            errorData?.message || 'Could not summarize channel',
            response.status
        );
    }

    return response.json();
}