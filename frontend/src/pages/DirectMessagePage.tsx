// import { useEffect, useState } from "react";
// import { useParams } from "react-router-dom";

// import type { DirectMessage } from "../../../packages/shared/src/schema.ts";
// import { getDirectMessages } from "../api/directMessages.ts";
// import { useAuthStore } from "../store/authStore.ts";

// function DirectMessagePage() {
//     const { username } = useParams();

//     const token = useAuthStore((state) => state.token);
//     const user = useAuthStore((state) => state.user);

//     const [messages, setMessages] = useState<DirectMessage[]>([]);
//     const [loading, setLoading] = useState(true);
//     const [error, setError] = useState("");

//     useEffect(() => {
//         async function loadMessages() {
//             if (!username || !token) {
//                 setError("You must be logged in to view direct messages.");
//                 setLoading(false);
//                 return;
//             }

//             try {
//                 setLoading(true);
//                 setError("");

//                 const conversation = await getDirectMessages(username, token);

//                 setMessages(conversation);
//             } catch (error) {
//                 console.error("Could not load direct messages:", error);
//                 setError("Could not load the conversation.");
//             } finally {
//                 setLoading(false);
//             }
//         }

//         loadMessages();
//     }, [username, token]);

//     if (loading) {
//         return <p>Loading conversation...</p>;
//     }

//     if (error) {
//         return <p className="message-error">{error}</p>;
//     }

//     return (
//         <section className="direct-message-page">
//             <h1>Conversation with {username}</h1>

//             {messages.length === 0 ? (
//                 <p>No messages yet. Start the conversation!</p>
//             ) : (
//                 <div className="channel-messages">
//                     {messages.map((message) => {
//                         const isOwnMessage = message.senderId === user?.userId;

//                         return (
//                             <article
//                                 className="message"
//                                 key={message.messageId}
//                             >
//                                 <strong className="message-username">
//                                     {isOwnMessage ? "You" : username}
//                                 </strong>

//                                 <p className="message-content">
//                                     {message.content}
//                                 </p>

//                                 <small className="message-timestamp">
//                                     {new Date(
//                                         message.createdAt,
//                                     ).toLocaleString()}
//                                 </small>
//                             </article>
//                         );
//                     })}
//                 </div>
//             )}
//         </section>
//     );
// }

// export default DirectMessagePage;










import { useEffect, useState, type SyntheticEvent } from "react";
import { useParams } from "react-router-dom";

import type { DirectMessage } from "../../../packages/shared/src/schema.ts";
import { getDirectMessages, sendDirectMessage } from "../api/directMessages.ts";
import MessageForm from "../components/MessageForm.tsx";
import { useAuthStore } from "../store/authStore.ts";

function DirectMessagePage() {
    const { username } = useParams();

    const token = useAuthStore((state) => state.token);
    const user = useAuthStore((state) => state.user);

    const [messages, setMessages] = useState<DirectMessage[]>([]);
    const [newMessage, setNewMessage] = useState("");
    const [loading, setLoading] = useState(true);
    const [sending, setSending] = useState(false);
    const [error, setError] = useState("");
    const [sendError, setSendError] = useState("");

    useEffect(() => {
        async function loadMessages() {
            if (!username || !token) {
                setError("You must be logged in to view direct messages.");
                setLoading(false);
                return;
            }

            try {
                setLoading(true);
                setError("");

                const conversation = await getDirectMessages(username, token);
                setMessages(conversation);
            } catch (error) {
                console.error("Could not load direct messages:", error);
                setError("Could not load the conversation.");
            } finally {
                setLoading(false);
            }
        }

        loadMessages();
    }, [username, token]);

    async function handleSendMessage(
        event: SyntheticEvent<HTMLFormElement>,
    ) {
        event.preventDefault();

        const content = newMessage.trim();

        if (!content || !username || !token || sending) {
            return;
        }

        try {
            setSending(true);
            setSendError("");

            const sentMessage = await sendDirectMessage(
                username,
                { content },
                token,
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

    if (loading) {
        return <p>Loading conversation...</p>;
    }

    if (error) {
        return <p className="message-error">{error}</p>;
    }

    return (
        <section className="direct-message-page">
            <h1>Conversation with {username}</h1>

            {messages.length === 0 ? (
                <p>No messages yet. Start the conversation!</p>
            ) : (
                <div className="channel-messages">
                    {messages.map((message) => {
                        const isOwnMessage = message.senderId === user?.userId;

                        return (
                            <article
                                className="message"
                                key={message.messageId}
                            >
                                <strong className="message-username">
                                    {isOwnMessage ? "You" : username}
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