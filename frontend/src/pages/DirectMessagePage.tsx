

import { useEffect, useState, type SyntheticEvent } from "react";
import { useParams } from "react-router-dom";

import type { DirectMessage } from "../../../packages/shared/src/schema.ts";
import { getDirectMessages, sendDirectMessage } from "../api/directMessages.ts";
import { getConversations, type User } from "../api/users.ts";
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
        async function loadMessages() {
			if (!recipientId || !user) {
				setLoading(false);
				return;
			}

            try {
                setLoading(true);
                setError("");

                const  [conversation, conversations]  = await Promise.all([getDirectMessages(recipientId), getConversations()]);

                setMessages(conversation);

				const conversationPartner = conversations.find(
                    (item) => item.userId === recipientId
                );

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

        loadMessages();
    }, [recipientId, user?.userId]);

    async function handleSendMessage(
        event: SyntheticEvent<HTMLFormElement>,
    ) {
        event.preventDefault();

        const content = newMessage.trim();

        if (!content || !recipientId || !user || !recipient ||
            recipient.isDeleted || sending) {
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
        return <p className="message-error">Conversation partner not found.</p>;
    }

    return (
        <section className="direct-message-page">
            <h1>Conversation with {recipient.username}</h1>

            {messages.length === 0 ? (
                <p>No messages yet.</p>
            ) : (
                <div className="channel-messages">
                    {messages.map((message) => {
                        const isOwnMessage = message.senderId === user.userId;

                        return (
                            <article
                                className="message"
                                key={message.messageId}
                            >
                                <strong className="message-username">
                                    {isOwnMessage ? "You" : recipient.username}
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
                        );
                    })}
                </div>
            )}

            <MessageForm
                newMessage={newMessage}
                setNewMessage={setNewMessage}
                sending={sending}
                sendError={sendError}
                handleSendMessage={handleSendMessage}
            />
        </section>
    );
}

export default DirectMessagePage;