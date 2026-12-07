
import { useState } from "react";
import type { SubmitEvent } from "react";
import { Link, useLocation } from "react-router-dom";

import { getUsers, type User } from "../api/users";
import { createChannel, ApiError } from "../api/channels";
import { useAuthStore } from "../store/authStore";
import PageHeader from "../components/PageHeader";

function MoreChannelsPage() {
	const user = useAuthStore((state) => state.user);
	const location = useLocation();

	// Channel creation
	const [showForm, setShowForm] = useState(false);
	const [channelName, setChannelName] = useState("");
	const [isLocked, setIsLocked] = useState(false);
	const [isCreating, setIsCreating] = useState(false);
	const [createError, setCreateError] = useState("");
	const [createdChannel, setCreatedChannel] = useState<{
		channelId: string;
		name: string;
	} | null>(null);

	// Users list
	const [users, setUsers] = useState<User[]>([]);
	const [showUsers, setShowUsers] = useState(false);
	const [usersLoading, setUsersLoading] = useState(false);
	const [usersLoaded, setUsersLoaded] = useState(false);
	const [usersError, setUsersError] = useState("");

	async function handleCreateChannel(event: SubmitEvent<HTMLFormElement>) {
		event.preventDefault();

		setIsCreating(true);
		setCreateError("");
		setCreatedChannel(null);

		try {
			const channel = await createChannel({
				name: channelName.trim(),
				isLocked,
			});

			setCreatedChannel({
				channelId: channel.channelId,
				name: channel.name,
			});

			setChannelName("");
			setIsLocked(false);
			setShowForm(false);
		} catch (error) {
			console.error(error);

			if (error instanceof ApiError && error.status === 401) {
				setCreateError("You must be logged in to create a channel.");
			} else {
				setCreateError("Could not create channel. Please try again.");
			}
		} finally {
			setIsCreating(false);
		}
	}

	async function handleToggleUsers() {
		if (showUsers) {
			setShowUsers(false);
			return;
		}

		setShowUsers(true);

		if (usersLoaded) return;

		setUsersLoading(true);
		setUsersError("");

		try {
			const result = await getUsers();
			setUsers(result);
			setUsersLoaded(true);
		} catch (error) {
			console.error(error);
			setUsersError("Could not load users.");
		} finally {
			setUsersLoading(false);
		}
	}

	return (
		<section className="explore-page cosmic-page cosmic-page--home">
			<PageHeader
				title="Explore"
				description="Discover channels and people in your Chappy community."
			/>

			{/* Channels */}
			<section className="explore-section cosmic-card">
				<h2>Channels</h2>

				<div className="explore-create-card">
					{user ? (
						<button
							type="button"
							className="cosmic-button"
							onClick={() => {
								setShowForm(true);
								setCreateError("");
								setCreatedChannel(null);
							}}
						>
							Create a channel
						</button>
					) : (
						<Link
							to="/login"
							state={{ from: location.pathname }}
							className="cosmic-button cosmic-button--secondary"
						>
							Log in to create a channel
						</Link>
					)}

					{showForm && user && (
						<form
							className="explore-form"
							onSubmit={handleCreateChannel}
						>
							<div className="explore-field">
								<label htmlFor="channelName">
									Channel name
								</label>

								<input
									id="channelName"
									type="text"
									value={channelName}
									onChange={(event) =>
										setChannelName(event.target.value)
									}
									required
									minLength={1}
									maxLength={50}
									placeholder="Enter channel name"
								/>
							</div>

							<label className="explore-checkbox-row">
								<input
									type="checkbox"
									checked={isLocked}
									onChange={(event) =>
										setIsLocked(event.target.checked)
									}
								/>
								Private / locked channel
							</label>

							{createError && (
								<p
									className="explore-feedback explore-feedback--error"
									role="alert"
								>
									{createError}
								</p>
							)}

							<div className="explore-form-actions">
								<button
									type="submit"
									className="cosmic-button"
									disabled={isCreating || !channelName.trim()}
								>
									{isCreating ? "Creating..." : "Create"}
								</button>

								<button
									type="button"
									className="cosmic-button"
									onClick={() => {
										setShowForm(false);
										setCreateError("");
									}}
									disabled={isCreating}
								>
									Cancel
								</button>
							</div>
						</form>
					)}

					{createdChannel && (
						<p
							className="explore-feedback explore-feedback--success"
							role="status"
						>
							Channel created successfully!{" "}
							<Link to={`/channel/${createdChannel.channelId}`}>
								Open #{createdChannel.name}
							</Link>
						</p>
					)}
				</div>
			</section>

			{/* Community members */}
			<section className="explore-section cosmic-card">
				<h2>Community members</h2>

				<div className="explore-form-actions">
					<button
						type="button"
						className="cosmic-button"
						onClick={handleToggleUsers}
						aria-expanded={showUsers}
					>
						{showUsers ? "Hide users" : "Browse users"}
					</button>

					{!user && (
						<Link
							to="/login"
							state={{ from: location.pathname }}
							className="cosmic-button cosmic-button--secondary"
						>
							Log in to message
						</Link>
					)}
				</div>

				{showUsers && (
					<div>
						{usersLoading && (
							<p className="cosmic-text-muted">
								Loading users...
							</p>
						)}

						{usersError && (
							<p
								className="explore-feedback explore-feedback--error"
								role="alert"
							>
								{usersError}
							</p>
						)}

						{!usersLoading && !usersError && users.length === 0 && (
							<p className="cosmic-text-muted">No users found.</p>
						)}

						{!usersLoading && !usersError && users.length > 0 && (
							// <ul className="explore-users-list">
							<ul
    className={`explore-users-list ${!user ? "explore-users-list--guest" : ""}`}
>
								{users
									.filter(
										(communityUser) =>
											communityUser.userId !==
											user?.userId,
									)
									.map((communityUser) => (
										<li key={communityUser.userId}>
											<span>
												{communityUser.username}
											</span>

											{user && (
												<Link
													className="cosmic-button cosmic-button--secondary"
													to={`/dm/${encodeURIComponent(communityUser.userId)}`}
												>
													Message
												</Link>
											)}
										</li>
									))}
							</ul>
						)}
					</div>
				)}
			</section>
		</section>
	);
}

export default MoreChannelsPage;
