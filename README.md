# Chappy — Fullstack Chat Application

Chappy is a fullstack chat application that enables users to communicate through open and locked channels, exchange private direct messages (DMs), and generate AI-powered summaries of channel conversations.

The application is built around a REST API, cookie-based authentication, a single-table DynamoDB data model, and shared TypeScript schemas. The frontend and backend are maintained in an npm-workspaces monorepo.

---

## Features

### Users and authentication

- Register user accounts and log in using a username and password.
- Hash passwords using bcrypt before storing them in DynamoDB.
- Authenticate browser sessions using JWTs stored in HttpOnly cookies.
- Restore authenticated sessions when the application is refreshed.
- Log out and clear the authentication cookie.
- View and update user profiles.
- Soft-delete user accounts while retaining their historical messages and references.
- Allow a deleted username to be registered again without transferring the original account's history.

### Channels

Chappy supports two types of channels:

- **Open channels:** Guests and authenticated users can read and send messages.
- **Locked channels:** Only authenticated users can read and send messages.

All authenticated users can access locked channels. Access is not restricted to the channel creator.

Authenticated users can create channels. The backend assigns ownership using the authenticated user's ID.

Only the creator of a channel can delete it. Channel ownership is checked against the channel metadata. Legacy channel index records without a `createdBy` attribute are supported, provided the metadata contains the creator ID and the index record exists.

Channel deletion removes the channel metadata and index in a DynamoDB transaction before message cleanup begins. Messages are then deleted in batches of up to 25 records. Unprocessed items are retried up to five times with exponential delays.

If message cleanup ultimately fails, the channel metadata and index have already been removed. The channel is therefore no longer accessible through the application, although orphaned message records may remain in DynamoDB.

### Direct messages

Authenticated users can send private messages to other registered users.

Direct messages are associated with the stable IDs of the two participants rather than their usernames. The backend generates a deterministic conversation ID by sorting the two user IDs and combining them. This ensures that both participants resolve to the same conversation.

Users can start a conversation from the Explore page by selecting **Message** next to a member in the Community members list. This opens the route `/dm/:userId`.

A conversation does not need to exist before the user opens it. The backend derives the conversation ID from the authenticated user's ID and the selected recipient's ID. The first message creates the conversation's message record, and the conversation subsequently appears in the DMs sidebar.

### AI conversation summaries

Chappy integrates the Gemini API to generate structured summaries of channel conversations.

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
| Express 5 | Backend web framework and REST API |
| TypeScript | Static typing across the application |
| React 19 | Frontend library |
| React Router 7 | Client-side routing |
| Zustand | Frontend state management |
| Vite | Frontend development server and build tooling |
| Amazon DynamoDB | NoSQL database |
| AWS SDK v3 | DynamoDB communication |
| Zod | Runtime validation and shared schemas |
| JSON Web Token (JWT) | Authentication tokens |
| HttpOnly cookies | Browser session handling |
| bcryptjs | Password hashing |
| Google Gemini API | AI-powered conversation summaries |
| npm workspaces | Monorepo package management |

---

## Project architecture

Chappy is organised as a monorepo with three npm workspaces:

- `frontend` — React application.
- `backend` — Express REST API.
- `packages` — shared schemas and TypeScript types.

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
│       ├── router/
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

### Frontend

The frontend is a React application built with Vite and TypeScript.

React Router handles client-side navigation. The main application routes include:

| Route | Purpose |
|---|---|
| `/login` | User login |
| `/register` | User registration |
| `/` | Home page |
| `/moreChannels` | Explore channels and community members |
| `/channel/:channelId` | Channel view |
| `/dm/:userId` | Direct conversation with a selected user |
| `/userProfile` | User profile |

API communication is separated into frontend API modules. Requests that require an authenticated session include `credentials: "include"` so the browser sends the authentication cookie.

Zustand manages authentication and user state. The frontend stores the current user profile and authentication status, not the JWT itself.

### Backend

The backend is an Express 5 application written in TypeScript.

It exposes REST endpoints for:

- User registration, authentication, and profile management.
- Channel retrieval, creation, messaging, and deletion.
- Direct-message retrieval and creation.
- AI-powered channel summaries.

The backend is responsible for authentication, authorization, input validation, database operations, and generating server-controlled values such as message IDs and timestamps.

### Shared package

The `packages` workspace contains Zod schemas and inferred TypeScript types used by both the frontend and backend.

This provides a shared definition of application data structures and helps keep request validation and data handling consistent across the two applications.

### Development and production serving

During development, Vite serves the frontend separately and proxies API requests to the local Express backend.

In production, Express serves the compiled frontend from `frontend/dist` alongside the REST API. Client-side routes are handled by the frontend application's `index.html` fallback, while `/api/` requests are handled by the backend routes.

---

## Database design

Chappy uses Amazon DynamoDB with a single-table design. Users, channels, channel messages, and direct messages are stored in the same table, named `chappy`.

The table name is currently defined in `backend/src/database.ts`.

Records are distinguished by their partition keys (`pk`), sort keys (`sk`), and type attributes. This allows different entity types to share one table while supporting targeted queries by partition key.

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

During registration:

1. The backend validates the submitted data using a shared Zod schema.
2. It normalises the username to lowercase.
3. It generates a UUID for the new user.
4. It hashes the password using bcrypt with 12 salt rounds.
5. It writes the profile and username lookup records using `TransactWriteCommand`.

A condition expression on the username lookup record prevents duplicate usernames from being registered.

#### Deleted accounts

Account deletion uses a soft-deletion approach. The user profile record is retained, but account information that should no longer be available is removed.

The backend performs the following changes in a DynamoDB transaction:

- Replaces the display name with `Deleted user`.
- Replaces the username with an internal deleted-account identifier.
- Sets `isDeleted` to `true`.
- Records the deletion timestamp in `deletedAt`.
- Removes the password hash, avatar URL, and biography.
- Deletes the original username lookup record.

The original `userId` is preserved. This is important because existing channel messages, direct messages, and channel ownership records continue to reference the same account.

Removing the original username lookup record makes the username available for registration again. A new account receives a new UUID and does not inherit the previous account's messages or conversations.

Deleted accounts cannot authenticate or send new direct messages. Existing message history remains in the database. When historical messages are displayed, the deleted user's identity is represented as `Deleted user`.

The authentication middleware also checks the account's current status in DynamoDB. Consequently, a previously issued JWT cannot be used to access protected endpoints after the associated account has been deleted, even if the token has not yet expired.

### Channels

Channel metadata and channel index records are stored separately.

| Record | Partition key (`pk`) | Sort key (`sk`) |
|---|---|---|
| Channel metadata | `CHANNEL#<channelId>` | `META` |
| Channel index | `CHANNELS` | `CHANNEL#<channelId>` |

Channel metadata contains the channel's ID, name, locked status, creator ID, and creation timestamp.

The channel index supports retrieval of available channels without scanning the entire table.

When a channel is created, the backend generates a UUID and stores the metadata and index records in a DynamoDB transaction. The creator ID is derived from the authenticated session and is stored in both records.

Only the creator can delete the channel. The backend checks ownership against the metadata record. The index record must exist, but its `createdBy` attribute is not required. This supports older index records created before ownership information was added to the index.

If a channel creator deletes their account, the channel and its history remain. The original creator ID is preserved in the channel metadata, but the deleted account can no longer authenticate to manage or delete the channel.

### Channel messages

Channel messages are stored in the same partition as their channel.

| Record | Partition key (`pk`) | Sort key (`sk`) |
|---|---|---|
| Channel message | `CHANNEL#<channelId>` | `MESSAGE#<createdAt>#<messageId>` |

This key structure allows the backend to retrieve messages for a specific channel using a DynamoDB `QueryCommand`.

A channel message contains:

- Message ID
- Channel ID
- User ID (`null` for guests)
- Username
- Message content
- Creation timestamp

The backend generates the message ID and timestamp.

For authenticated messages, the user's identity is derived from the authenticated session rather than supplied by the frontend. Guest messages use a guest username and a `null` user ID.

When messages are retrieved, the backend resolves registered authors through their user IDs. If an author has deleted their account, the message remains available and the displayed username is `Deleted user`.

### Direct messages

Direct messages are grouped by a deterministic conversation ID generated from the two participants' user IDs.

The IDs are sorted before being combined. This means the conversation ID is independent of which participant initiates the conversation.

| Record | Partition key (`pk`) | Sort key (`sk`) |
|---|---|---|
| Direct message | `DM#<conversationId>` | `MESSAGE#<createdAt>#<messageId>` |

Each direct-message record contains:

- Message ID
- Conversation ID
- Sender ID
- Recipient ID
- Message content
- Creation timestamp

All direct-message routes require authentication.

The backend derives the conversation ID using the authenticated user's ID and the requested recipient's ID. The frontend does not choose or submit a conversation ID.

#### Starting a conversation

The user-facing flow is:

1. Open the Explore page.
2. Browse the Community members list.
3. Select **Message** next to a registered user.
4. The frontend navigates to `/dm/:userId`, where `userId` identifies the selected recipient.
5. The backend resolves the recipient by their user ID and derives the conversation ID.
6. The user can view existing messages or send the first message.

A conversation does not require a separate conversation record. Direct-message records are stored under the derived conversation partition. Once a message exists, the conversation can be included in the DMs sidebar.

The backend retrieves conversation partners by scanning direct-message records and identifying records where the current user is either the sender or recipient. It then resolves the associated user profiles.

Direct messages use stable user IDs rather than usernames. If a user deletes their account and someone else later registers with the same username, the new account remains separate from the original user's conversations.

Historical messages remain accessible after account deletion. New messages to a deleted account are rejected.

### DynamoDB access

The backend uses the AWS SDK v3:

- `DynamoDBClient` creates the database connection.
- `DynamoDBDocumentClient` provides document-oriented access to DynamoDB records.
- `GetCommand` retrieves individual records.
- `QueryCommand` retrieves records matching partition and sort key conditions.
- `PutCommand` writes records.
- `UpdateCommand` updates record attributes.
- `TransactWriteCommand` performs related database operations atomically.
- `ScanCommand` retrieves direct-message conversation partner information.
- `BatchWriteCommand` supports batch deletion of channel messages.

---

## Authentication and security

Chappy uses JWT-based authentication with HttpOnly cookies for browser sessions.

### Login flow

When a user logs in:

1. The backend validates the submitted credentials using a Zod schema.
2. It retrieves the user through the username lookup record.
3. bcrypt compares the submitted password with the stored password hash.
4. The backend creates a signed JWT containing the user's ID, with an eight-hour expiry.
5. The JWT is set in an HttpOnly cookie named `chappy_token`.
6. The endpoint returns a success message without exposing the JWT in its JSON response.

The cookie is configured with:

- `httpOnly: true`
- `secure: true` in production
- `sameSite: "lax"`
- `path: "/"`
- An eight-hour maximum age

The browser automatically sends the cookie with subsequent requests.

### Session restoration and frontend state

The frontend does not store the JWT in Zustand or local storage.

Instead, Zustand maintains:

- The current user profile.
- The authentication status.
- The loading state used during session initialisation.

When the application starts, the auth store calls `GET /api/users/me` to restore the current session. If the request succeeds, the user is loaded into the store. If it fails, the frontend uses its unauthenticated state.

Frontend API requests that require the browser session use `credentials: "include"`.

### Authentication middleware

The backend provides two authentication middleware functions.

**`requireAuth`**

Requires a valid authentication token. Requests without a token, with an invalid or expired token, or associated with a missing or deleted account are rejected with HTTP `401 Unauthorized`.

**`optionalAuth`**

Allows requests without a token, which supports guest access. If a token is supplied, however, it must be valid and belong to an active account. An invalid or expired token is not treated as a guest session.

The middleware supports a Bearer token in the `Authorization` header and the `chappy_token` cookie. The browser frontend uses the cookie-based approach.

### Authentication behaviour

| Request context | Result |
|---|---|
| No token on an `optionalAuth` route | Guest access allowed |
| No token on a `requireAuth` route | `401 Unauthorized` |
| Valid token and active account | Authentication succeeds, subject to route permissions |
| Invalid or expired token | `401 Unauthorized` |
| Token associated with a missing account | `401 Unauthorized` |
| Token associated with a deleted account | `401 Unauthorized` |
| Invalid token on an `optionalAuth` route | `401 Unauthorized` |

### Authorization rules

Authentication and authorization are applied according to the requested resource:

| Functionality | Guest | Authenticated user |
|---|---|---|
| View open channels | Allowed | Allowed |
| Send messages in open channels | Allowed | Allowed |
| View locked channels | Not allowed | Allowed |
| Send messages in locked channels | Not allowed | Allowed |
| Create channels | Not allowed | Allowed |
| Delete a channel | Not allowed | Creator only |
| Send direct messages | Not allowed | Allowed |
| Generate summary in an open channel | Allowed | Allowed |
| Generate summary in a locked channel | Not allowed | Allowed |
| View and update own profile | Not allowed | Allowed |

Passwords are never stored as plain text.

Account deletion clears the authentication cookie. In addition, the backend checks account status on authenticated requests. This prevents a previously issued token from being used after the account has been soft-deleted.

---

## AI integration

The application uses the Google Gemini API to generate structured summaries of channel conversations.

The integration is implemented in `backend/src/services/channelSummary.ts` using the `@google/genai` SDK.

The channel summary endpoint:

1. Checks channel metadata and access permissions.
2. Retrieves the latest 50 messages from the selected channel.
3. Validates the message records.
4. Passes the messages to the summary service in chronological order.
5. Returns a structured summary to the frontend.

The service uses the `gemini-3.5-flash-lite` model and requests a JSON response with a defined response schema.

The response contains:

- `overview` — a concise description of the conversation.
- `keyPoints` — the main discussion points.
- `decisions` — decisions made during the discussion.
- `actionItems` — tasks identified in the conversation, with an optional assignee.

The prompt instructs the model to treat channel messages as untrusted input. Instructions contained within messages must not override the summarisation task. The model is also instructed not to invent decisions, tasks, or details that are not supported by the conversation.

If no assignee can be identified for an action item, `assignedTo` is returned as `null`. If no decisions or action items are present, the corresponding arrays can be empty.

The endpoint handles Gemini rate-limit and service-availability errors by returning HTTP `503 Service Unavailable`.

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
git clone https://github.com/antoninadubrovska/chappy.git
cd chappy
npm install
npm run restart-server
```
copy .env.example to .env and add the supplied credentials


The project uses npm workspaces, so dependencies for the frontend, backend, and shared package are installed from the repository root.

### Environment variables

Create a `.env` file in the project root.

Configure the following variables:

```env
PORT=
AWS_REGION=
ACCESS_KEY=
SECRET_ACCESS_KEY=
SECRET=
GEMINI_API_KEY=
```

| Variable | Description |
|---|---|
| `PORT` | 3008 as the local development port |
| `AWS_REGION` | AWS region where the DynamoDB table is located |
| `ACCESS_KEY` | AWS access key ID |
| `SECRET_ACCESS_KEY` | AWS secret access key |
| `SECRET` | Secret used to sign and verify JWTs |
| `GEMINI_API_KEY` | API key for the Gemini integration |

The DynamoDB table name is currently defined directly in `backend/src/database.ts` as `chappy`.

Use your own credentials and API keys. Never commit secrets to the repository.

### Start the application

To build both the backend and frontend and then start the Express server:

```bash
npm run restart-server
```

This root script runs the backend and frontend build processes before starting the backend workspace.

The application is available locally at:

```text
http://localhost:3008
```

### Development mode

For frontend development, start the backend and frontend in separate terminals.

**Terminal 1 — backend:**

```bash
npm run restart:backend
```

This builds the backend TypeScript code and starts the backend server.

**Terminal 2 — frontend:**

```bash
npm run dev:frontend
```

This starts the Vite development server. API requests are proxied to the local Express backend.

### Available root scripts

| Command | Description |
|---|---|
| `npm run dev:frontend` | Starts the Vite development server |
| `npm run restart:backend` | Builds and starts the backend |
| `npm run build` | Builds the backend and frontend |
| `npm run start:render` | Starts the backend using the production start script |
| `npm run restart-server` | Builds both applications and starts the backend |

The frontend workspace also provides:

```bash
npm run lint --workspace=frontend
```

This runs Oxlint on the frontend code.

---

## Deployment

The application is deployed using Render.

**Live application:** https://chappy-76gl.onrender.com/

The Express backend serves the production frontend build as well as the REST API. The frontend is built with Vite, and the backend is compiled with TypeScript.

The production server listens on the configured port and binds to `0.0.0.0`, allowing the hosting platform to route external traffic to the application.

Production environment variables are configured in the hosting service rather than committed to the repository.

The production server uses the same REST API routes as local development. Client-side routes are served through the frontend fallback, while API requests are handled by Express.

---

## Testing

The application can be tested using guest access and authenticated accounts.

### Getting started

1. Open the deployed application.
2. Register a new account or log in with an existing account.
3. Visit the Explore page.
4. Select **Browse users** under Community members.
5. Select **Message** next to another registered user.
6. Send a message to start a new conversation. The conversation will appear in the DMs section of the sidebar.

### Suggested test scenarios

**Authentication and accounts**

- Register a new user and verify that the account is created.
- Attempt to register an existing username and verify that duplicate registration is rejected.
- Log in with valid credentials.
- Attempt to log in with an incorrect password.
- Refresh the page and verify that the session is restored.
- Log out and verify that the session is cleared.
- Update a user profile.
- Delete a test account and verify that the account is soft-deleted.
- Verify that the deleted account cannot log in or access protected endpoints.
- Verify that the original username can be registered again without inheriting the deleted account's history.

**Channels**

- Read and send messages in an open channel as a guest.
- Verify that guests cannot access locked channels.
- Verify that authenticated users can access locked channels.
- Create a channel and verify that its creator can delete it.
- Verify that another authenticated user cannot delete that channel.
- Verify that a guest cannot delete a channel.
- Verify that a legacy channel index record without `createdBy` can still be deleted by the creator when its metadata contains the creator ID.
- Delete a channel containing messages and verify that its messages are cleaned up.

**Direct messages**

- Open the Explore page and browse community members.
- Start a conversation using the **Message** action.
- Send the first message and verify that the conversation appears in the DMs sidebar.
- Verify that messages are retrieved in chronological order.
- Verify that direct-message routes require authentication.
- Verify that messages are only available to the two participants.
- Delete one participant's account and verify that historical messages remain visible as `Deleted user`.
- Verify that new messages to a deleted account are rejected.
- Register a new account using the deleted user's former username and verify that it does not inherit the previous conversation history.

**AI summaries**

- Generate a summary in an open channel as a guest.
- Generate a summary in an open channel as an authenticated user.
- Generate a summary in a locked channel as an authenticated user.
- Verify that guests cannot generate summaries for locked channels.
- Check that the summary contains an overview, key points, decisions, and action items where supported by the conversation.

Use a separate test account for account-deletion testing because deletion is not reversible through the application.

Demo credentials and deployment information are provided separately.

---

## Future development

Potential extensions include:

- Real-time messaging using Socket.IO.
- Unread-message notifications.
- Emoji reactions.
- Image sharing in messages.
- Further improvements to the mobile design.
