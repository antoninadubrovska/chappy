# Chappy — Fullstack Chat Application

Chappy is a fullstack chat application that enables users to communicate through open and locked channels, exchange private direct messages (DMs), and generate AI-powered summaries of channel conversations.

The project demonstrates REST API development, authentication and authorization, NoSQL database design, shared TypeScript schemas, and integration between a React frontend and an Express backend.

---

## Features

### Users and authentication

- Register user accounts and log in using a username and password.
- Passwords are hashed using bcrypt before being stored in DynamoDB.
- JWT-based authentication using HttpOnly cookies.
- Restore authenticated sessions when the application is refreshed.
- Log out and clear the authentication cookie.
- View and update user profiles.

### Channels

Chappy supports two types of channels:

- **Open channels:** Guests and authenticated users can read and send messages.
- **Locked channels:** Only authenticated users can read and send messages.

All authenticated users can access locked channels. Access is not restricted to the channel creator.

Authenticated users can create channels through the backend API. Creator-only channel deletion is not yet implemented.

### Direct messages

Authenticated users can send private messages to other registered users.

Each conversation is identified by a conversation ID generated from the IDs of its two participants. The IDs are sorted before being combined, ensuring that the same pair of users always produces the same conversation ID.

The backend derives the conversation ID using the authenticated user's ID and the selected recipient's ID. This prevents clients from choosing arbitrary conversation IDs when retrieving conversations.

### AI conversation summaries

Chappy integrates the Gemini API to generate AI-powered summaries of channel conversations.

A summary includes:

- An overview of the conversation.
- Key discussion points.
- Decisions.
- Action items, including assigned users where available.

The backend retrieves the latest 50 messages from the selected channel and sends them to the AI service.

AI summaries are available to guests in open channels and authenticated users in both open and locked channels. Channel access is checked before messages are retrieved for summarisation.

---

## Technologies

| Technology | Purpose |
|---|---|
| Node.js | JavaScript runtime |
| Express | Backend web framework |
| TypeScript | Type safety |
| React | Frontend library |
| React Router | Client-side navigation |
| Zustand | Frontend state management |
| Vite | Frontend development and build tooling |
| Amazon DynamoDB | NoSQL database |
| AWS SDK | Database communication |
| Zod | Data validation and shared schemas |
| JWT | Authentication tokens |
| HttpOnly cookies | Browser session handling |
| bcrypt | Password hashing |
| Gemini API | AI-powered conversation summaries |
| npm workspaces | Monorepo package management |

---

## Project architecture

Chappy is organised as a monorepo with separate frontend, backend, and shared-code workspaces.

```text
chappy/
│
├── backend/
│   └── src/
│       ├── routes/
│       │   ├── users.ts
│       │   ├── channels.ts
│       │   └── messages.ts
│       ├── services/
│       │   └── channelSummary.ts
│       ├── database.ts
│       ├── middleware.ts
│       ├── utils.ts
│       └── server.ts
│
├── frontend/
│   └── src/
│       ├── api/
│       ├── components/
│       ├── pages/
│       ├── store/
│       └── ...
│
├── packages/
│   └── shared/
│       └── src/
│           └── schema.ts
│
├── package.json
└── ...
```

The backend provides the REST API and communicates with Amazon DynamoDB. The frontend communicates with the backend through HTTP requests.

The shared package contains TypeScript types and Zod schemas used by both frontend and backend. This keeps data structures and validation consistent across the application.

The Express server also serves the production frontend build. During development, Vite serves the frontend separately and proxies API requests to the backend.

---

## Database design

Chappy uses Amazon DynamoDB with a single-table design. Users, channels, channel messages, and direct messages are stored in the same table, named `chappy`.

The DynamoDB table name is currently hardcoded as `chappy` in `backend/src/database.ts`.

Different record types are identified by their partition keys (`pk`), sort keys (`sk`), and type attributes.

### Users

A user profile record contains:

- User ID
- Username
- Display name
- Password hash
- Creation date
- Optional avatar URL
- Optional biography

Usernames are normalised to lowercase.

A separate username lookup record maps a username to its corresponding user ID.

| Record | Partition key (`pk`) | Sort key (`sk`) |
|---|---|---|
| Username lookup | `USERNAMES` | `USERNAME#<username>` |
| User profile | `USER#<userId>` | `PROFILE` |

During registration, the backend generates a UUID for the user and hashes the password using bcrypt with 12 salt rounds.

The profile and username lookup records are written using a DynamoDB transaction. A condition expression prevents an existing username from being registered again.

### Channels

Each channel has a metadata record containing its channel ID, name, lock status, creator ID, and creation date.

| Record | Partition key (`pk`) | Sort key (`sk`) |
|---|---|---|
| Channel metadata | `CHANNEL#<channelId>` | `META` |
| Channel index | `CHANNELS` | `CHANNEL#<channelId>` |

The channel metadata record stores the full channel information. The channel index allows the backend to retrieve the channel list through a query on the `CHANNELS` partition.

The `isLocked` property determines whether a channel is open or locked. The `createdBy` property identifies the user who created the channel.

Channel creation writes both records in one DynamoDB transaction.

### Channel messages

Channel messages are stored in the same partition as their channel.

| Record | Partition key (`pk`) | Sort key (`sk`) |
|---|---|---|
| Channel message | `CHANNEL#<channelId>` | `MESSAGE#<createdAt>#<messageId>` |

This allows the backend to retrieve messages for a specific channel using a DynamoDB query.

Messages contain:

- Message ID
- Channel ID
- User ID (or `null` for guests)
- Username
- Message content
- Creation timestamp

The backend generates the message ID and timestamp. For authenticated messages, the user's identity is derived from the authenticated session rather than supplied by the frontend.

### Direct messages

Direct messages are grouped by conversation ID.

A conversation ID is generated from the two participants' user IDs. The IDs are sorted before being combined, so the same pair of users always produces the same conversation ID.

| Record | Partition key (`pk`) | Sort key (`sk`) |
|---|---|---|
| Direct message | `DM#<conversationId>` | `MESSAGE#<createdAt>#<messageId>` |

Each direct message contains:

- Message ID
- Conversation ID
- Sender ID
- Recipient ID
- Message content
- Creation timestamp

All direct-message routes require authentication. The backend calculates the conversation ID from the authenticated user and the requested recipient.

Messages are retrieved in chronological order using a DynamoDB query.

### DynamoDB access

The backend uses the AWS SDK:

- `DynamoDBClient` creates the database connection.
- `DynamoDBDocumentClient` simplifies working with JavaScript objects.
- `GetCommand` retrieves individual records.
- `QueryCommand` retrieves records matching partition and sort key conditions.
- `PutCommand` writes records.
- `UpdateCommand` updates profile attributes.
- `TransactWriteCommand` writes related records together in a transaction.
- `ScanCommand` retrieves direct-message conversation partner information.

---

## Authentication and security

Chappy uses JWT-based authentication and HttpOnly cookies.

When a user logs in:

1. The backend validates the login data using a Zod schema.
2. It retrieves the user using the username lookup record.
3. bcrypt compares the submitted password with the stored password hash.
4. The backend creates a signed JWT containing the user's ID, with an eight-hour expiry.
5. The backend sets the JWT in an HttpOnly cookie named `chappy_token`.
6. The login endpoint returns a success message without exposing the JWT in the JSON response.

The browser automatically sends the cookie with subsequent requests.

The frontend does not persist the JWT in Zustand or local storage. Instead, Zustand stores the authenticated user's profile and authentication status.

When the application starts, it calls the `/api/users/me` endpoint to restore the current session.

The backend middleware supports two authentication modes:

- `requireAuth`: requires a valid authentication token.
- `optionalAuth`: allows guests when no token is present, but verifies the token if one is supplied.

This allows public functionality, such as open-channel messaging and AI summaries, to work for guests while protecting locked channels and direct messages.

Passwords are never stored as plain text.

---

## AI integration

The application uses the Gemini API to generate summaries of channel conversations.

The backend retrieves the latest 50 messages from the selected channel, validates the stored message data, and passes the conversation to the AI service.

The AI response is structured into:

- Overview
- Key points
- Decisions
- Action items

Channel access is checked before messages are retrieved and sent for summarisation. Guests can use this functionality in open channels, while locked channels require authentication.

---

## Installation and local development

### Prerequisites

- Node.js 24
- npm
- An AWS account with access to the Chappy DynamoDB table
- A Gemini API key

### Clone the repository

```bash
git clone <repository-url>
cd chappy
npm install
```

### Environment variables

Create a `.env` file in the project root.

Configure the following variables:

```env
AWS_REGION=
ACCESS_KEY=
SECRET_ACCESS_KEY=
SECRET=
GEMINI_API_KEY=
```

| Variable | Description |
|---|---|
| `AWS_REGION` | AWS region where the DynamoDB table is located |
| `ACCESS_KEY` | AWS access key ID |
| `SECRET_ACCESS_KEY` | AWS secret access key |
| `SECRET` | Secret used to sign and verify JWTs |
| `GEMINI_API_KEY` | API key for Gemini AI integration |

The DynamoDB table name is currently defined directly in `backend/src/database.ts` as `chappy`.

Use your own credentials and API keys. Never commit secrets to the repository.

### Start the application

Build both the backend and frontend, then start the Express server:

```bash
npm run restart-server
```

The application will be available at:

```text
http://localhost:3008
```

### Development mode

For frontend development, start the backend and frontend in separate terminals.

**Terminal 1 — backend:**

```bash
npm run restart:backend
```

**Terminal 2 — frontend:**

```bash
npm run dev:frontend
```

The Vite development server proxies API requests to the local Express backend.

---

## Deployment

The application is deployed using Render.

The Express backend serves the production frontend build as well as the REST API.

Production environment variables are configured in the hosting service rather than committed to the repository.

---

## Testing

The application can be tested using both guest access and authenticated accounts.

Suggested test scenarios:

- Register a new user and log in.
- Refresh the page and verify that the session persists.
- Log out and verify that the session is cleared.
- Read and send messages in an open channel as a guest.
- Verify that guests cannot access locked channels.
- Verify that authenticated users can access locked channels.
- Send direct messages between two users and verify conversation privacy.
- Generate AI summaries in open and locked channels according to the access rules.
- Update a user profile.
- Verify that users cannot access another user's private conversations.

Demo credentials and deployment information are provided separately.

---

## Future development

Potential extensions include:

- Creator-only channel deletion.
- User account deletion.
- Real-time messaging using Socket.IO.
- Unread-message notifications.
- Emoji reactions.
- Image sharing in messages.