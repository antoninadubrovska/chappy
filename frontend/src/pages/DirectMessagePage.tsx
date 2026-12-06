
import { useEffect, useState, type SyntheticEvent } from "react";
import { useParams } from "react-router-dom";

import type { DirectMessage } from "../../../packages/shared/src/schema.ts";
import {
    getDirectMessages,
    sendDirectMessage,
} from "../api/directMessages.ts";
import {
    getConversations,
    getUsers,
    type User,
} from "../api/users.ts";
import MessageForm from "../components/MessageForm.tsx";
import { useAuthStore } from "../store/authStore.ts";
import Welcome from "../components/Welcome.tsx";

function DirectMessagePage() {
    const { userId: recipientId } = useParams();
    const user = useAuthStore((state) => state.user);

    const [messages, setMessages] = useState<DirectMessage[]>([]);
    const [recipient, setRecipient] = useState<User | null>(null);
    const [newMessage, setNewMessage] = useState("");
    const [loading, setLoading] = useState(true);
    const [sending, setSending] = useState(false);
    const [error, setError] = useState("");
    const [sendError, setSendError] = useState("");

    useEffect(() => {
        async function loadConversation() {
            if (!recipientId || !user) {
                setLoading(false);
                return;
            }

            try {
                setLoading(true);
                setError("");
                setRecipient(null);

                const [conversation, allUsers, conversations] =
                    await Promise.all([
                        getDirectMessages(recipientId),
                        getUsers(),
                        getConversations(),
                    ]);

                setMessages(conversation);

                // Active users are available through getUsers().
                // Deleted users are available through existing conversations.
                const conversationPartner =
                    allUsers.find((item) => item.userId === recipientId) ??
                    conversations.find((item) => item.userId === recipientId);

                if (!conversationPartner) {
                    throw new Error("Conversation partner not found");
                }

                setRecipient(conversationPartner);
            } catch (error) {
                console.error("Could not load direct messages:", error);
                setError("Could not load the conversation.");
            } finally {
                setLoading(false);
            }
        }

        loadConversation();
    }, [recipientId, user?.userId]);

    async function handleSendMessage(
        event: SyntheticEvent<HTMLFormElement>,
    ) {
        event.preventDefault();

        const content = newMessage.trim();

        if (
            !content ||
            !recipientId ||
            !user ||
            !recipient ||
            recipient.isDeleted ||
            sending
        ) {
            return;
        }

        try {
            setSending(true);
            setSendError("");

            const sentMessage = await sendDirectMessage(
                recipientId,
                { content },
            );

            setMessages((previousMessages) => [
                ...previousMessages,
                sentMessage,
            ]);

            setNewMessage("");
        } catch (error) {
            console.error("Could not send direct message:", error);
            setSendError("Could not send your message. Please try again.");
        } finally {
            setSending(false);
        }
    }

    if (!user) {
        return <Welcome />;
    }

    if (loading) {
        return <p>Loading conversation...</p>;
    }

    if (error) {
        return <p className="message-error">{error}</p>;
    }

    if (!recipient) {
        return (
            <p className="message-error">
                Conversation partner not found.
            </p>
        );
    }

    return (
        <section className="direct-message-page">
            <h1>Conversation with {recipient.username}</h1>

            {messages.length === 0 ? (
                <p>No messages yet. Start the conversation!</p>
            ) : (
                <div className="channel-messages">
                    {messages.map((message) => (
                        <article
                            className="message"
                            key={message.messageId}
                        >
                            <strong className="message-username">
                                {message.senderId === user.userId
                                    ? "You"
                                    : recipient.username}
                            </strong>

                            <p className="message-content">
                                {message.content}
                            </p>

                            <small className="message-timestamp">
                                {new Date(
                                    message.createdAt,
                                ).toLocaleString()}
                            </small>
                        </article>
                    ))}
                </div>
            )}

            {recipient.isDeleted ? (
                <p className="message-error" role="status">
                    This account has been deleted. You can still view
                    your conversation, but you cannot send new messages.
                </p>
            ) : (
                <MessageForm
                    newMessage={newMessage}
                    setNewMessage={setNewMessage}
                    sending={sending}
                    sendError={sendError}
                    handleSendMessage={handleSendMessage}
                />
            )}
        </section>
    );
}

export default DirectMessagePage;
