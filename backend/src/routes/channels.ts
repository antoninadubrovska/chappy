import { Router } from "express";
import {
	QueryCommand,
	TransactWriteCommand,
	PutCommand,
	BatchWriteCommand,
	GetCommand,
} from "@aws-sdk/lib-dynamodb";

import { db, TABLE_NAME, getUserById, getChannelById } from "../database.ts";
import {
	channelIndexFromDbSchema,
	type ChannelIndexFromDb,
	channelCreationSchema,
	// Message,
	type Message,
	messageFromDbSchema,
	guestMessageCreationSchema,
	authenticatedMessageCreationSchema,
	channelFromDbSchema,
} from "../../../packages/shared/src/schema.ts";
import { randomUUID } from "node:crypto";
import { requireAuth, optionalAuth } from "../middleware.ts";
import { summarizeChannelMessages } from "../services/channelSummary.ts";



const router = Router();

// GET /api/channels
router.get("/", async (_req, res) => {
	try {
		const result = await db.send(
			new QueryCommand({
				TableName: TABLE_NAME,
				KeyConditionExpression: "pk = :pk",
				ExpressionAttributeValues: {
					":pk": "CHANNELS",
				},
			}),
		);

		const channels: ChannelIndexFromDb[] = (result.Items ?? []).map(
			(item) => channelIndexFromDbSchema.parse(item),
		);

		return res.status(200).json(channels);
	} catch (error) {
		console.error("GET /api/channels error:", error);
		return res.sendStatus(500);
	}
});

// CHANNEL MESSAGES

// GET /api/channels/:channelId/messages
// router.get("/:channelId/messages", optionalAuth, async (req, res) => {
// 	const channelId = req.params.channelId;

// 	if (typeof channelId !== "string") {
// 		return res.sendStatus(400);
// 	}

// 	try {
// 		// Retrieve channel metadata
// 		const channel = await getChannelById(channelId);


// 		if (!channel) {
// 			return res.sendStatus(404);
// 		}

// 		// Validate channel metadata
// 		const channelResult = channelFromDbSchema.safeParse(channel);

// 		if (!channelResult.success) {
// 			console.error(
// 				"Invalid channel metadata:",
// 				channelResult.error.issues,
// 			);
// 			return res.sendStatus(500);
// 		}

// 		const userId = res.locals.userId;

// 		// Guests cannot access locked channels
// 		if (channelResult.data.isLocked && !userId) {
// 			return res.sendStatus(403);
// 		}

// 		// retrieve messages
// 		const result = await db.send(
// 			new QueryCommand({
// 				TableName: TABLE_NAME,
// 				KeyConditionExpression: "pk = :pk AND begins_with(sk, :sk)",
// 				ExpressionAttributeValues: {
// 					":pk": `CHANNEL#${channelId}`,
// 					":sk": "MESSAGE#",
// 				},
// 				// messages in ascending order
// 				ScanIndexForward: true,
// 			}),
// 		);

// 		const messages: Message[] = (result.Items ?? []).map((item) => {
// 			const message = messageFromDbSchema.parse(item);

// 			return {
// 				messageId: message.messageId,
// 				channelId: message.channelId,
// 				userId: message.userId,
// 				username: message.username,
// 				content: message.content,
// 				createdAt: message.createdAt,
// 			};
// 		});

// 		return res.status(200).json(messages);
// 	} catch (error) {
// 		console.error("GET channel messages error:", error);
// 		return res.sendStatus(500);
// 	}
// });




// GET /api/channels/:channelId/messages
router.get("/:channelId/messages", optionalAuth, async (req, res) => {
    const channelId = req.params.channelId;

    if (typeof channelId !== "string") {
        return res.sendStatus(400);
    }

    try {
        // Retrieve channel metadata
        const channel = await getChannelById(channelId);

        if (!channel) {
            return res.sendStatus(404);
        }

        // Validate channel metadata
        const channelResult = channelFromDbSchema.safeParse(channel);

        if (!channelResult.success) {
            console.error(
                "Invalid channel metadata:",
                channelResult.error.issues,
            );
            return res.sendStatus(500);
        }

        const userId = res.locals.userId;

        // Guests cannot access locked channels
        if (channelResult.data.isLocked && !userId) {
            return res.sendStatus(403);
        }

        // Retrieve messages
        const result = await db.send(
            new QueryCommand({
                TableName: TABLE_NAME,
                KeyConditionExpression: "pk = :pk AND begins_with(sk, :sk)",
                ExpressionAttributeValues: {
                    ":pk": `CHANNEL#${channelId}`,
                    ":sk": "MESSAGE#",
                },
                // Messages in ascending order
                ScanIndexForward: true,
            }),
        );

        // Resolve deleted authors without modifying stored messages
        const messages: Message[] = await Promise.all(
            (result.Items ?? []).map(async (item) => {
                const message = messageFromDbSchema.parse(item);

                let username = message.username;

                if (message.userId) {
                    const author = await getUserById(message.userId);

                    if (author && "isDeleted" in author && author.isDeleted) {
                        username = "Deleted user";
                    }
                }

                return {
                    messageId: message.messageId,
                    channelId: message.channelId,
                    userId: message.userId,
                    username,
                    content: message.content,
                    createdAt: message.createdAt,
                };
            }),
        );

        return res.status(200).json(messages);
    } catch (error) {
        console.error("GET channel messages error:", error);
        return res.sendStatus(500);
    }
});



// POST channels/:channelId/messages
router.post("/:channelId/messages", optionalAuth, async (req, res) => {
	const channelId = req.params.channelId;

	if (typeof channelId !== "string") {
		return res.sendStatus(400);
	}

	const userId = res.locals.userId;

	let username = "";
	let messageUserId: string | null = null;
	let content = "";

	try {
		// Retrieve channel metadata
		const channel = await getChannelById(channelId);

		if (!channel) {
			return res.sendStatus(404);
		}

		// Validate channel metadata
		const channelResult = channelFromDbSchema.safeParse(channel);

		if (!channelResult.success) {
			console.error(
				"Invalid channel metadata:",
				channelResult.error.issues,
			);
			return res.sendStatus(500);
		}

		// Guests cannot send messages to locked channels
		if (channelResult.data.isLocked && !userId) {
			return res.sendStatus(403);
		}

		// Validate the request
		if (userId) {
			const result = authenticatedMessageCreationSchema.safeParse(
				req.body,
			);

			if (!result.success) {
				return res.status(400).json({
					message: "Invalid message data",
					errors: result.error.issues,
				});
			}

			content = result.data.content;
		} else {
			const result = guestMessageCreationSchema.safeParse(req.body);

			if (!result.success) {
				return res.status(400).json({
					message: "Invalid message data",
					errors: result.error.issues,
				});
			}

			username = result.data.username;
			messageUserId = null;
			content = result.data.content;
		}

		// Look up authenticated user
		if (userId) {
			const user = await getUserById(userId);

			if (!user) {
				return res.sendStatus(401);
			}

			username = user.username;
			messageUserId = userId;
		}

		// Create message
		const messageId = randomUUID();
		const createdAt = new Date().toISOString();

		const message: Message = {
			messageId,
			channelId,
			userId: messageUserId,
			username,
			content,
			createdAt,
		};

		// Store message in the channel's partition
		await db.send(
			new PutCommand({
				TableName: TABLE_NAME,
				Item: {
					pk: `CHANNEL#${channelId}`,
					sk: `MESSAGE#${createdAt}#${messageId}`,
					type: "MESSAGE",
					...message,
				},
			}),
		);

		return res.status(201).json(message);
	} catch (error) {
		console.error("POST channel message error:", error);
		return res.sendStatus(500);
	}
});

// CHANNELS

// POST /api/channels
router.post("/", requireAuth, async (req, res) => {
	const result = channelCreationSchema.safeParse(req.body);

	if (!result.success) {
		return res.status(400).json({
			message: "Invalid channel data",
			errors: result.error.issues,
		});
	}

	const { name, isLocked } = result.data;

	const channelId = randomUUID();
	const createdAt = new Date().toISOString();
	const createdBy = res.locals.userId;

	try {
		await db.send(
			new TransactWriteCommand({
				TransactItems: [
					{
						Put: {
							TableName: TABLE_NAME,
							Item: {
								pk: `CHANNEL#${channelId}`,
								sk: "META",
								type: "CHANNEL",
								channelId,
								name,
								isLocked,
								createdBy,
								createdAt,
							},
							ConditionExpression: "attribute_not_exists(pk)",
						},
					},
					{
						Put: {
							TableName: TABLE_NAME,
							Item: {
								pk: "CHANNELS",
								sk: `CHANNEL#${channelId}`,
								type: "CHANNEL_INDEX",
								channelId,
								name,
								isLocked,
								createdBy: res.locals.userId,
							},
							ConditionExpression: "attribute_not_exists(pk)",
						},
					},
				],
			}),
		);

		return res.status(201).json({
			channelId,
			name,
			isLocked,
			createdBy,
			createdAt,
		});
	} catch (error) {
		console.error("POST /api/channels error:", error);
		return res.sendStatus(500);
	}
});

// DELETE /api/channels/:channelId
router.delete("/:channelId", requireAuth, async (req, res) => {
	const channelId = req.params.channelId;
	const userId = res.locals.userId;

	if (typeof channelId !== "string") {
		return res.sendStatus(400);
	}

	try {
		// 1. Retrieve channel metadata
		const channel = await getChannelById(channelId);

		if (!channel) {
			return res.sendStatus(404);
		}

		// 2. Legacy channels have no recorded creator.
		// They cannot be deleted.
		if (
			typeof channel.createdBy !== "string" ||
			channel.createdBy.length === 0
		) {
			return res.status(403).json({
				message: "This channel cannot be deleted.",
			});
		}

		// 3. Check ownership
		if (channel.createdBy !== userId) {
			return res.status(403).json({
				message: "You can only delete channels you created.",
			});
		}

		// 4. Retrieve channel index record
		const indexResult = await db.send(
			new GetCommand({
				TableName: TABLE_NAME,
				Key: {
					pk: "CHANNELS",
					sk: `CHANNEL#${channelId}`,
				},
			}),
		);

		const channelIndex = indexResult.Item;

		if (
			!channelIndex ||
			typeof channelIndex.createdBy !== "string" ||
			channelIndex.createdBy.length === 0
		) {
			return res.status(403).json({
				message: "This channel cannot be deleted.",
			});
		}

		// 5. Check ownership in both records
		if (channel.createdBy !== userId || channelIndex.createdBy !== userId) {
			return res.status(403).json({
				message: "You can only delete channels you created.",
			});
		}

		// 6. Retrieve all messages, including paginated results
		let lastEvaluatedKey: Record<string, unknown> | undefined;
		const messageKeys: { pk: string; sk: string }[] = [];

		do {
			const result = await db.send(
				new QueryCommand({
					TableName: TABLE_NAME,
					KeyConditionExpression: "pk = :pk AND begins_with(sk, :sk)",
					ExpressionAttributeValues: {
						":pk": `CHANNEL#${channelId}`,
						":sk": "MESSAGE#",
					},
					ExclusiveStartKey: lastEvaluatedKey,
				}),
			);

			for (const item of result.Items ?? []) {
				messageKeys.push({
					pk: item.pk as string,
					sk: item.sk as string,
				});
			}

			lastEvaluatedKey = result.LastEvaluatedKey;
		} while (lastEvaluatedKey);

		// 7. Delete messages in batches of maximum 25
		for (let i = 0; i < messageKeys.length; i += 25) {
			const batch = messageKeys.slice(i, i + 25);

			let pending = batch.map((key) => ({
				DeleteRequest: {
					Key: key,
				},
			}));

			let attempts = 0;

			while (pending.length > 0 && attempts < 5) {
				const result = await db.send(
					new BatchWriteCommand({
						RequestItems: {
							[TABLE_NAME]: pending,
						},
					}),
				);

				pending = (result.UnprocessedItems?.[TABLE_NAME] ??
					[]) as typeof pending;

				if (pending.length > 0) {
					attempts++;

					await new Promise((resolve) =>
						setTimeout(resolve, 100 * 2 ** attempts),
					);
				}
			}

			if (pending.length > 0) {
				throw new Error("Could not delete all channel messages.");
			}
		}

		// 8. Delete channel metadata and channel index atomically
		await db.send(
			new TransactWriteCommand({
				TransactItems: [
					{
						Delete: {
							TableName: TABLE_NAME,
							Key: {
								pk: `CHANNEL#${channelId}`,
								sk: "META",
							},
							ConditionExpression: "createdBy = :createdBy",
							ExpressionAttributeValues: {
								":createdBy": userId,
							},
						},
					},
					{
						Delete: {
							TableName: TABLE_NAME,
							Key: {
								pk: "CHANNELS",
								sk: `CHANNEL#${channelId}`,
							},
							ConditionExpression: "createdBy = :createdBy",
							ExpressionAttributeValues: {
								":createdBy": userId,
							},
						},
					},
				],
			}),
		);

		return res.status(200).json({
			message: "Channel deleted successfully.",
		});
	} catch (error) {
		console.error("DELETE /api/channels/:channelId error:", error);
		return res.status(500).json({
			message: "Could not delete channel.",
		});
	}
});

// AI SUMMARY


// POST /api/channels/:channelId/summary
router.post("/:channelId/summary", optionalAuth, async (req, res) => {
	const channelId = req.params.channelId;

	if (typeof channelId !== "string") {
		return res.sendStatus(400);
	}

	try {
		// 1. Check that the channel exists
		const channel = await getChannelById(channelId);

		if (!channel) {
			return res.sendStatus(404);
		}

		// 2. Validate channel metadata
		const channelResult = channelFromDbSchema.safeParse(channel);

		if (!channelResult.success) {
			console.error(
				"Invalid channel metadata:",
				channelResult.error.issues,
			);
			return res.sendStatus(500);
		}

		// Guests cannot access summaries of locked channels
		if (channelResult.data.isLocked && !res.locals.userId) {
			return res.status(403).json({
				message: "You must be logged in to access this channel.",
			});
		}

		// 3. Retrieve the latest 50 messages
		const result = await db.send(
			new QueryCommand({
				TableName: TABLE_NAME,
				KeyConditionExpression: "pk = :pk AND begins_with(sk, :sk)",
				ExpressionAttributeValues: {
					":pk": `CHANNEL#${channelId}`,
					":sk": "MESSAGE#",
				},
				ScanIndexForward: false,
				Limit: 50,
			}),
		);

		// 4. Validate and map messages
		const messages: Message[] = (result.Items ?? [])
			.map((item) => messageFromDbSchema.parse(item))
			.reverse()
			.map((message) => ({
				messageId: message.messageId,
				channelId: message.channelId,
				userId: message.userId,
				username: message.username,
				content: message.content,
				createdAt: message.createdAt,
			}));

		if (messages.length === 0) {
			return res.status(400).json({
				message: "There are no messages to summarize.",
			});
		}

		// 5. Generate summary
		const summary = await summarizeChannelMessages(messages);

		// 6. Return summary
		return res.status(200).json({
			channelId,
			messageCount: messages.length,
			summary,
		});
	} catch (error) {
		console.error("POST channel summary error:", error);

		// Temporary AI service availability or quota issues
		if (
			error &&
			typeof error === "object" &&
			"status" in error &&
			(error.status === 503 || error.status === 429)
		) {
			return res.status(503).json({
				message:
					"AI summaries are temporarily unavailable. Please try again later.",
			});
		}

		return res.status(500).json({
			message: "Failed to generate channel summary.",
		});
	}
});

export default router;
