

import { Router } from "express";
import { randomUUID } from "node:crypto";
import {
    ScanCommand,
    type ScanCommandInput,
    type ScanCommandOutput,
} from "@aws-sdk/lib-dynamodb";

import {
	getUserById,
    getDirectMessages,
    saveDirectMessage,
	db,
    TABLE_NAME,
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



// GET /api/messages/conversations
// Retrieve users with whom the current user has exchanged messages

router.get("/conversations", async (_req, res) => {
    const userId = res.locals.userId;

    try {
        const conversationPartners = new Set<string>();

        let lastEvaluatedKey: ScanCommandInput["ExclusiveStartKey"] =
            undefined;

        do {
            const result: ScanCommandOutput = await db.send(
                new ScanCommand({
                    TableName: TABLE_NAME,
                    FilterExpression:
                        "#type = :type AND (senderId = :userId OR recipientId = :userId)",
                    ExpressionAttributeNames: {
                        "#type": "type",
                    },
                    ExpressionAttributeValues: {
                        ":type": "DIRECT_MESSAGE",
                        ":userId": userId,
                    },
                    ExclusiveStartKey: lastEvaluatedKey,
                })
            );

            result.Items?.forEach((item) => {
                const message = item as {
                    senderId: string;
                    recipientId: string;
                };

                const partnerId =
                    message.senderId === userId
                        ? message.recipientId
                        : message.senderId;

                if (partnerId) {
                    conversationPartners.add(partnerId);
                }
            });

            lastEvaluatedKey = result.LastEvaluatedKey;
        } while (lastEvaluatedKey);

        const users = await Promise.all(
            [...conversationPartners].map(async (partnerId) => {
                const partner = await getUserById(partnerId);

                if (!partner) {
                    return null;
                }

				const isDeleted =
				"isDeleted" in partner && partner.isDeleted;

                return {
                    userId: partner.userId,
                    username: isDeleted ? "Deleted user" : partner.username,
                    isDeleted,
                };
            })
        );

        return res.status(200).json(users.filter((user) => user !== null));
    } catch (error) {
        console.error("GET conversations error:", error);
        return res.sendStatus(500);
    }
});



// GET /api/messages/:userId
// Retrieve the conversation with another user
router.get("/:userId", async (req, res) => {
    const recipientId = req.params.userId;
    const userId = res.locals.userId;

    if (typeof recipientId !== "string") {
        return res.sendStatus(400);
    }

    try {
        // Find the recipient
        const recipient = await getUserById(recipientId);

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


// POST /api/messages/:userId
// Send a direct message to another user
router.post("/:userId", async (req, res) => {
    const recipientId = req.params.userId;
    const userId = res.locals.userId;

    if (typeof recipientId !== "string") {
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
        const recipient = await getUserById(recipientId);

        if (!recipient) {
            return res.sendStatus(404);
        }

        // Prevent users from sending messages to themselves
        if (recipientId === userId) {
            return res.status(400).json({
                message: "You cannot send a message to yourself",
            });
        }

		if ("isDeleted" in recipient && recipient.isDeleted) {
            return res.status(403).json({
                message: "You cannot message a deleted account",
            });
        }

        // Generate conversation ID
        const conversationId = getConversationId(
            userId,
            recipientId,
        );

        // Create the message
        const message: DirectMessage = {
            messageId: randomUUID(),
            conversationId,
            senderId: userId,
            recipientId,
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