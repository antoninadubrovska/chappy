import type {
    DirectMessage,
    DirectMessageCreation,
} from "../../../packages/shared/src/schema.ts";

import { ApiError } from "./channels.js";


export async function getDirectMessages(
    username: string,
): Promise<DirectMessage[]> {
    const response = await fetch(
        `/api/messages/${encodeURIComponent(username)}`,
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
    username: string,
    message: DirectMessageCreation,
): Promise<DirectMessage> {
    const response = await fetch(
        `/api/messages/${encodeURIComponent(username)}`,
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