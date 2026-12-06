import { useState, useEffect } from "react";
import { NavLink, useLocation } from "react-router-dom";
import {
	getChannels,
	deleteChannel,
	ApiError,
	type Channel,
} from "../api/channels";
import { useAuthStore } from "../store/authStore";

type ChannelListProps = {
	onNavigate: () => void;
};

function ChannelList({ onNavigate }: ChannelListProps) {
	const [channels, setChannels] = useState<Channel[]>([]);
	const [error, setError] = useState("");
	const [deletingId, setDeletingId] = useState<string | null>(null);

	const user = useAuthStore((state) => state.user);
	const location = useLocation();

	useEffect(() => {
		setError("");

		getChannels()
			.then(setChannels)
			.catch((error) => {
				console.error(error);
				setError("Could not load channels.");
			});
	}, [location.pathname]);

	async function handleDelete(channel: Channel) {
		const confirmed = window.confirm(
			`Are you sure you want to delete "#${channel.name}"? This will also delete all its messages.`,
		);

		if (!confirmed) return;

		setDeletingId(channel.channelId);
		setError("");

		try {
			await deleteChannel(channel.channelId);

			setChannels((currentChannels) =>
				currentChannels.filter(
					(item) => item.channelId !== channel.channelId,
				),
			);
		} catch (error) {
			if (error instanceof ApiError) {
				setError(error.message);
			} else {
				setError("Could not delete channel.");
			}
		} finally {
			setDeletingId(null);
		}
	}

	return (
		<>
			{error && <p role="alert">{error}</p>}

			{channels.map((channel) => (
				<div className="sidebar-channel" key={channel.channelId}>
					<NavLink
						to={`/channel/${channel.channelId}`}
						onClick={onNavigate}
					>
						# {channel.name} {channel.isLocked && "🔑"}
					</NavLink>

					{/* only the creator sees the delete button */}
					{user && channel.createdBy === user.userId && (
						<button
							type="button"
							className="sidebar-channel-delete"
							onClick={() => handleDelete(channel)}
							disabled={deletingId === channel.channelId}
							aria-label={`Delete ${channel.name} channel`}
							title={`Delete ${channel.name}`}
						>
							{deletingId === channel.channelId ? "…" : "×"}
						</button>
					)}
				</div>
			))}
		</>
	);
}

export default ChannelList;
