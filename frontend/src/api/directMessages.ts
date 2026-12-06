import type {
    DirectMessage,
    DirectMessageCreation,
} from "../../../packages/shared/src/schema.ts";

import { ApiError } from "./channels.js";


export async function getDirectMessages(
    userId: string,
): Promise<DirectMessage[]> {
    const response = await fetch(
        `/api/messages/${encodeURIComponent(userId)}`,
        {
			credentials: "include", },
    );

    if (!response.ok) {
        throw new ApiError(
            "Could not retrieve direct messages",
            response.status,
        );
    }

    return response.json();
}


export async function sendDirectMessage(
    userId: string,
    message: DirectMessageCreation,
): Promise<DirectMessage> {
    const response = await fetch(
        `/api/messages/${encodeURIComponent(userId)}`,
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
			credentials: "include",
            body: JSON.stringify(message),
        },
    );

    if (!response.ok) {
        throw new ApiError(
            "Could not send direct message",
            response.status,
        );
    }

    return response.json();
}