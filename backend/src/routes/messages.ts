// Only authenticated users can access DMs.
// The recipient must be a registered user.



import { Router } from "express";
import { randomUUID } from "node:crypto";

import {
    getUserByUsername,
    getDirectMessages,
    saveDirectMessage,
} from "../database.ts";

import {
    directMessageCreationSchema,
    directMessageFromDbSchema,
    type DirectMessage,
} from "../../../packages/shared/src/schema.ts";

import { requireAuth } from "../middleware.ts";
import { getConversationId } from "../utils.ts";

const router = Router();

// All direct message routes require authentication
router.use(requireAuth);


// GET /api/messages/:username
// Retrieve the conversation with another user
router.get("/:username", async (req, res) => {
    const username = req.params.username;
    const userId = res.locals.userId;

    if (typeof username !== "string") {
        return res.sendStatus(400);
    }

    try {
        // Find the recipient
        const recipient = await getUserByUsername(username);

        if (!recipient) {
            return res.sendStatus(404);
        }

        // Prevent users from opening a DM with themselves
        if (recipient.userId === userId) {
            return res.status(400).json({
                message: "You cannot open a conversation with yourself",
            });
        }

        // Generate the shared conversation ID
        const conversationId = getConversationId(
            userId,
            recipient.userId,
        );

        // Retrieve conversation messages
        const items = await getDirectMessages(conversationId);

        // Validate database records and return public message data
        const messages: DirectMessage[] = items.map((item) => {
            const message = directMessageFromDbSchema.parse(item);

            return {
                messageId: message.messageId,
                conversationId: message.conversationId,
                senderId: message.senderId,
                recipientId: message.recipientId,
                content: message.content,
                createdAt: message.createdAt,
            };
        });

        return res.status(200).json(messages);
    } catch (error) {
        console.error("GET direct messages error:", error);
        return res.sendStatus(500);
    }
});


// POST /api/messages/:username
// Send a direct message to another user
router.post("/:username", async (req, res) => {
    const username = req.params.username;
    const userId = res.locals.userId;

    if (typeof username !== "string") {
        return res.sendStatus(400);
    }

    // Validate the request body
    const result = directMessageCreationSchema.safeParse(req.body);

    if (!result.success) {
        return res.status(400).json({
            message: "Invalid message data",
            errors: result.error.issues,
        });
    }

    try {
        // Find the recipient
        const recipient = await getUserByUsername(username);

        if (!recipient) {
            return res.sendStatus(404);
        }

        // Prevent users from sending messages to themselves
        if (recipient.userId === userId) {
            return res.status(400).json({
                message: "You cannot send a message to yourself",
            });
        }

        // Generate conversation ID
        const conversationId = getConversationId(
            userId,
            recipient.userId,
        );

        // Create the message
        const message: DirectMessage = {
            messageId: randomUUID(),
            conversationId,
            senderId: userId,
            recipientId: recipient.userId,
            content: result.data.content,
            createdAt: new Date().toISOString(),
        };

        // Save the message to DynamoDB
        // const savedMessage = await saveDirectMessage(message);
		await saveDirectMessage(message);

        return res.status(201).json(message);
    } catch (error) {
        console.error("POST direct message error:", error);
        return res.sendStatus(500);
    }
});

export default router;