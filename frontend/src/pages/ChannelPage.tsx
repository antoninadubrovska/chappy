
import { Link, useParams } from "react-router-dom";
import { useEffect, useState } from "react";
import {
	ApiError,
	getChannels,
	getChannelMessages,
	sendChannelMessage,
	type Channel,
} from "../api/channels";
import type { Message } from "../../../packages/shared/src/schema";
import { useAuthStore } from "../store/authStore";
import type { SyntheticEvent } from "react";
import { getGuestUsername } from "../utils/guestUsername";
import ChannelMessages from "../components/ChannelMessages";
import MessageForm from "../components/MessageForm";
import ChannelSummary from "../components/ChannelSummary";

function ChannelPage() {
	const { channelId } = useParams();
	const user = useAuthStore((state) => state.user);

	const [channel, setChannel] = useState<Channel | null>(null);
	const [messages, setMessages] = useState<Message[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState("");
	const [accessDenied, setAccessDenied] = useState(false);

	const [newMessage, setNewMessage] = useState("");
	const [sending, setSending] = useState(false);
	const [sendError, setSendError] = useState("");

	async function handleSendMessage(event: SyntheticEvent<HTMLFormElement>) {
		event.preventDefault();

		if (!channelId || !newMessage.trim()) return;

		setSending(true);
		setSendError("");

		try {
			let message: Message;

			if (user) {
				// Logged-in user: backend identifies the user from the cookie
				message = await sendChannelMessage(channelId, {
					content: newMessage,
				});
			} else {
				// Guest user
				message = await sendChannelMessage(channelId, {
					username: getGuestUsername(),
					content: newMessage,
				});
			}

			setMessages((previousMessages) => [
				...previousMessages,
				message,
			]);

			setNewMessage("");
		} catch (error) {
			setSendError(
				error instanceof Error
					? error.message
					: "Could not send message",
			);
		} finally {
			setSending(false);
		}
	}

	useEffect(() => {
		async function loadChannel() {
			if (!channelId) return;

			setLoading(true);
			setError("");
			setChannel(null);
			setMessages([]);
			setAccessDenied(false);

			try {
				const channels = await getChannels();

				const currentChannel = channels.find(
					(channel) => channel.channelId === channelId,
				);

				if (!currentChannel) {
					throw new Error("Channel not found");
				}

				setChannel(currentChannel);

				// Browser sends the authentication cookie automatically
				const channelMessages = await getChannelMessages(channelId);

				setMessages(channelMessages);
			} catch (error) {
				if (error instanceof ApiError && error.status === 403) {
					setAccessDenied(true);
				} else {
					setError(
						error instanceof Error
							? error.message
							: "Something went wrong",
					);
				}
			} finally {
				setLoading(false);
			}
		}

		loadChannel();
	}, [channelId, user?.userId]);

	if (loading) return <p>Loading channel...</p>;
	if (error) return <p>{error}</p>;
	if (!channel) return <p>Channel not found</p>;

	return (
		<main className="channel-page">
			<header className="channel-header">
				<h1># {channel.name}</h1>
			</header>

			{accessDenied ? (
				<section className="cosmic-card cosmic-access-denied">
					<div
						className="cosmic-access-denied__icon"
						aria-hidden="true"
					>
						🔒
					</div>

					<p className="cosmic-eyebrow">PRIVATE SPACE</p>

					<h2>This channel is private</h2>

					<p className="cosmic-access-denied__description">
						Sign in to access this conversation and join the
						community.
					</p>

					<div className="cosmic-access-denied__actions">
						<Link
							to="/login"
							state={{ from: `/channel/${channelId}` }}
							className="cosmic-button"
						>
							Log in
						</Link>

						<Link
							to="/register"
							className="cosmic-button cosmic-button--secondary"
						>
							Create account
						</Link>
					</div>
				</section>
			) : (
				<>
					<ChannelMessages messages={messages} />

					<MessageForm
						newMessage={newMessage}
						setNewMessage={setNewMessage}
						sending={sending}
						sendError={sendError}
						handleSendMessage={handleSendMessage}
					/>

					<ChannelSummary channelId={channelId!} />
				</>
			)}
		</main>
	);
}

export default ChannelPage;
