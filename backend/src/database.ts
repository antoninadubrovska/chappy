import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient,  GetCommand, QueryCommand, PutCommand, } from "@aws-sdk/lib-dynamodb";
import { userProfileSchema } from "../../packages/shared/src/schema.ts";


const region = process.env.AWS_REGION;
const accessKeyId = process.env.ACCESS_KEY;
const secretAccessKey = process.env.SECRET_ACCESS_KEY;

if (!region || !accessKeyId || !secretAccessKey) {
	throw new Error("Missing DynamoDB environment variables.");
}

const dynamoDBClient = new DynamoDBClient({
	region,
	credentials: {
		accessKeyId,
		secretAccessKey,
	},
});

export const db = DynamoDBDocumentClient.from(dynamoDBClient);

export const TABLE_NAME = "chappy";


// the first record is to discover the userId, the second is to retrieve the password hash

export async function getUserByUsername(username: string) {
    const normalizedUsername = username.toLowerCase()

    const usernameResult = await db.send(new QueryCommand({
        TableName: TABLE_NAME,
        KeyConditionExpression: 'pk = :pk AND sk = :sk',
        ExpressionAttributeValues: {
            ':pk': 'USERNAMES',
            ':sk': `USERNAME#${normalizedUsername}`
        }
    }))

    const usernameItem = usernameResult.Items?.[0]

    if (!usernameItem) {
        return undefined
    }

    const profileResult = await db.send(new GetCommand({
        TableName: TABLE_NAME,
        Key: {
            pk: `USER#${usernameItem.userId}`,
            sk: 'PROFILE'
        }
    }))

    return profileResult.Item
}

// authenticated users
export async function getUserById(userId: string) {
    const result = await db.send(new GetCommand({
        TableName: TABLE_NAME,
        Key: {
            pk: `USER#${userId}`,
            sk: 'PROFILE'
        }
    }))

	// function distinguishes valid active and deleted profiles through the shared schema
    if (!result.Item) {
		return undefined;
	}

	return userProfileSchema.parse(result.Item);
}



// retrieve channel metadata
export async function getChannelById(channelId: string) {
    const result = await db.send(new GetCommand({
        TableName: TABLE_NAME,
        Key: {
            pk: `CHANNEL#${channelId}`,
            sk: 'META'
        }
    }));

    return result.Item;
}


// retrieve direct messages for a conversation
export async function getDirectMessages(conversationId: string) {
    const result = await db.send(
        new QueryCommand({
            TableName: TABLE_NAME,
            KeyConditionExpression: "pk = :pk AND begins_with(sk, :sk)",
            ExpressionAttributeValues: {
                ":pk": `DM#${conversationId}`,
                ":sk": "MESSAGE#",
            },
            ScanIndexForward: true,
        })
    );

    return result.Items ?? [];
}

// save a direct message
export async function saveDirectMessage(
    message: {
        messageId: string;
        conversationId: string;
        senderId: string;
        recipientId: string;
        content: string;
        createdAt: string;
    }
) {
    const item = {
        ...message,
        pk: `DM#${message.conversationId}`,
        sk: `MESSAGE#${message.createdAt}#${message.messageId}`,
        type: "DIRECT_MESSAGE",
    };

    await db.send(
        new PutCommand({
            TableName: TABLE_NAME,
            Item: item,
        })
    );

    return item;
}