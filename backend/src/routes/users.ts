import { Router } from "express";
import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import {
	TransactWriteCommand,
	QueryCommand,
	GetCommand,
	UpdateCommand,
} from "@aws-sdk/lib-dynamodb";
import { db, TABLE_NAME, getUserByUsername } from "../database.ts";
import {
	userRegistrationSchema,
	loginCredentialsSchema,
	userProfileUpdateSchema,
} from "../../../packages/shared/src/schema.ts";
import jwt from "jsonwebtoken";
import { requireAuth, AUTH_COOKIE_NAME } from "../middleware.ts";

const router = Router();

const SECRET = process.env.SECRET;

const cookieOptions = {
	httpOnly: true,
	secure: process.env.NODE_ENV === "production",
	sameSite: "lax" as const,
	path: "/",
};

if (!SECRET) {
	throw new Error("Missing JWT secret.");
}

router.get("/", async (_req, res) => {
	try {
		const result = await db.send(
			new QueryCommand({
				TableName: TABLE_NAME,
				KeyConditionExpression: "pk = :pk AND begins_with(sk, :prefix)",
				ExpressionAttributeValues: {
					":pk": "USERNAMES",
					":prefix": "USERNAME#",
				},
			}),
		);

		const users =
			result.Items?.map((item) => ({
				userId: item.userId,
				username: item.username,
			})) ?? [];

		return res.json(users);
	} catch (error) {
		console.error(error);

		return res.status(500).json({
			message: "Could not retrieve users",
		});
	}
});

router.get("/me", requireAuth, async (_req, res) => {
	try {
		const result = await db.send(
			new GetCommand({
				TableName: TABLE_NAME,
				Key: {
					pk: `USER#${res.locals.userId}`,
					sk: "PROFILE",
				},
			}),
		);

		if (!result.Item) {
			return res.status(404).json({ message: "User not found" });
		}

		return res.json({
			userId: result.Item.userId,
			username: result.Item.username,
			displayName: result.Item.displayName,
			avatarUrl: result.Item.avatarUrl,
			bio: result.Item.bio,
			createdAt: result.Item.createdAt,
		});
	} catch (error) {
		console.error(error);
		return res.status(500).json({ message: "Could not retrieve user" });
	}
});

// patch - update profile

router.patch("/me", requireAuth, async (req, res) => {
	const validation = userProfileUpdateSchema.safeParse(req.body);

	if (!validation.success) {
		return res.status(400).json({
			message: "Invalid profile data",
			errors: validation.error.issues,
		});
	}

	const { displayName, avatarUrl, bio } = validation.data;
	const userId = res.locals.userId;

	try {
		const updateExpression = avatarUrl
			? "SET displayName = :displayName, avatarUrl = :avatarUrl, bio = :bio"
			: "SET displayName = :displayName, bio = :bio REMOVE avatarUrl";

		const result = await db.send(
			new UpdateCommand({
				TableName: TABLE_NAME,
				Key: {
					pk: `USER#${userId}`,
					sk: "PROFILE",
				},
				UpdateExpression: updateExpression,
				ExpressionAttributeValues: {
					":displayName": displayName,
					":bio": bio,
					...(avatarUrl ? { ":avatarUrl": avatarUrl } : {}),
				},
				ConditionExpression:
					"attribute_exists(pk) AND attribute_exists(sk)",
				ReturnValues: "ALL_NEW",
			}),
		);

		const updatedUser = result.Attributes;

		return res.json({
			userId: updatedUser?.userId,
			username: updatedUser?.username,
			displayName: updatedUser?.displayName,
			avatarUrl: updatedUser?.avatarUrl,
			bio: updatedUser?.bio,
			createdAt: updatedUser?.createdAt,
		});
	} catch (error) {
		if (
			error instanceof Error &&
			error.name === "ConditionalCheckFailedException"
		) {
			return res.status(404).json({
				message: "User not found",
			});
		}

		console.error(error);

		return res.status(500).json({
			message: "Could not update profile",
		});
	}
});



// DELETE /api/users/me
router.delete("/me", requireAuth, async (_req, res) => {
    const userId = res.locals.userId;

    try {
        const result = await db.send(
            new GetCommand({
                TableName: TABLE_NAME,
                Key: {
                    pk: `USER#${userId}`,
                    sk: "PROFILE",
                },
            }),
        );

        const user = result.Item;

        if (!user || user.isDeleted) {
            return res.sendStatus(404);
        }

        const deletedAt = new Date().toISOString();
        const deletedUsername = `deleted-${userId}`;

        await db.send(
            new TransactWriteCommand({
                TransactItems: [
                    {
                        Update: {
                            TableName: TABLE_NAME,
                            Key: {
                                pk: `USER#${userId}`,
                                sk: "PROFILE",
                            },
                            UpdateExpression:
                                "SET username = :username, displayName = :displayName, isDeleted = :isDeleted, deletedAt = :deletedAt REMOVE passwordHash, avatarUrl, bio",
                            ExpressionAttributeValues: {
                                ":username": deletedUsername,
                                ":displayName": "Deleted user",
                                ":isDeleted": true,
                                ":deletedAt": deletedAt,
                            },
                            ConditionExpression:
                                "attribute_exists(pk) AND attribute_exists(sk) AND attribute_not_exists(isDeleted)",
                        },
                    },
                    {
                        Delete: {
                            TableName: TABLE_NAME,
                            Key: {
                                pk: "USERNAMES",
                                sk: `USERNAME#${user.username}`,
                            },
                            ConditionExpression: "userId = :userId",
                            ExpressionAttributeValues: {
                                ":userId": userId,
                            },
                        },
                    },
                ],
            }),
        );

        res.clearCookie(AUTH_COOKIE_NAME, cookieOptions);

        return res.status(200).json({
            message: "Account deleted successfully",
        });
    } catch (error) {
        console.error("Account deletion error:", error);

        return res.status(500).json({
            message: "Could not delete account",
        });
    }
});















router.post("/login", async (req, res) => {
	// validate before accessing the credentials
	const result = loginCredentialsSchema.safeParse(req.body);

	if (!result.success) {
		return res.status(400).json({
			message: "Invalid login credentials",
		});
	}

	const { username, password } = result.data;

	try {
		// DynamoDB function retrieves the profile
		const user = await getUserByUsername(username);

		if (!user) {
			return res.status(401).json({
				message: "Invalid username or password",
			});
		}

		// compare the plain password with the stored hash
		const passwordMatches = await bcrypt.compare(
			password,
			user.passwordHash,
		);

		if (!passwordMatches) {
			return res.status(401).json({
				message: "Invalid username or password",
			});
		}

		// generate JWT
		const token = jwt.sign({ userId: user.userId }, SECRET, {
			expiresIn: "8h",
		});

		// Set the authentication cookie
		res.cookie(AUTH_COOKIE_NAME, token, {
			...cookieOptions,
			maxAge: 8 * 60 * 60 * 1000, // 8 hours
		});

		// return res.status(200).json(response);

		return res.status(200).json({
			message: "Logged in successfully",
		});

	} catch (error) {
		console.error(error);

		return res.status(500).json({
			message: "Could not log in",
		});
	}
});

// POST /api/users/logout
router.post("/logout", (_req, res) => {
	res.clearCookie(AUTH_COOKIE_NAME, cookieOptions);

	return res.status(200).json({
		message: "Logged out successfully",
	});
});

router.post("/register", async (req, res) => {
	const result = userRegistrationSchema.safeParse(req.body);

	if (!result.success) {
		return res.status(400).json({
			message: "Invalid registration data",
			errors: result.error.issues,
		});
	}

	const { username, displayName, password } = result.data;

	const normalizedUsername = username.toLowerCase();

	try {
		const userId = randomUUID();
		const createdAt = new Date().toISOString();
		const passwordHash = await bcrypt.hash(password, 12);

		await db.send(
			new TransactWriteCommand({
				TransactItems: [
					{
						Put: {
							TableName: TABLE_NAME,
							Item: {
								pk: `USER#${userId}`,
								sk: "PROFILE",
								userId,
								username: normalizedUsername,
								displayName,
								passwordHash,
								createdAt,
							},
						},
					},
					{
						Put: {
							TableName: TABLE_NAME,
							Item: {
								pk: "USERNAMES",
								sk: `USERNAME#${normalizedUsername}`,
								userId,
								username: normalizedUsername,
							},
							ConditionExpression: "attribute_not_exists(pk)",
						},
					},
				],
			}),
		);

		return res.status(201).json({
			userId,
			username: normalizedUsername,
			displayName,
			createdAt,
		});
	} catch (error) {
		if (
			error instanceof Error &&
			error.name === "TransactionCanceledException"
		) {
			return res.status(409).json({
				message: "Username is already taken",
			});
		}

		console.error(error);

		return res.status(500).json({
			message: "Could not register user",
		});
	}
});

export default router;
