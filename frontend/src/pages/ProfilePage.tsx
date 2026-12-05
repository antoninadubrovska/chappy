import { useAuthStore } from "../store/authStore";
import { useState } from "react";
import { updateProfile } from "../api/users";
import type { UserProfileUpdate } from "../api/users";
import Welcome from "../components/Welcome";
import PageHeader from "../components/PageHeader";

function ProfilePage() {
	const user = useAuthStore((state) => state.user);
	const updateUser = useAuthStore((state) => state.updateUser);

	const [isEditing, setIsEditing] = useState(false);

	const [formData, setFormData] = useState({
		displayName: user?.displayName ?? "",
		avatarUrl: user?.avatarUrl ?? "",
		bio: user?.bio ?? "",
	});

	const [isSaving, setIsSaving] = useState(false);
	const [error, setError] = useState("");

	async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();

		if (!user) {
			setError("You need to be logged in to update your profile.");
			return;
		}

		setIsSaving(true);
		setError("");

		const profileData: UserProfileUpdate = {
			displayName: formData.displayName.trim(),
			avatarUrl: formData.avatarUrl.trim(),
			bio: formData.bio.trim(),
		};

		try {
			const updatedUser = await updateProfile(profileData);

			updateUser(updatedUser);
			setIsEditing(false);
		} catch (error) {
			setError(
				error instanceof Error
					? error.message
					: "Something went wrong while updating your profile.",
			);
		} finally {
			setIsSaving(false);
		}
	}

	function handleChange(
		event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
	) {
		const { name, value } = event.target;

		setFormData((previousData) => ({
			...previousData,
			[name]: value,
		}));
	}

	function handleEdit() {
		setFormData({
			displayName: user?.displayName ?? "",
			avatarUrl: user?.avatarUrl ?? "",
			bio: user?.bio ?? "",
		});

		setError("");
		setIsEditing(true);
	}

	function handleCancel() {
		setFormData({
			displayName: user?.displayName ?? "",
			avatarUrl: user?.avatarUrl ?? "",
			bio: user?.bio ?? "",
		});

		setError("");
		setIsEditing(false);
	}

	if (!user) {
		return <Welcome />;
	}

	const initials = user.displayName
		.split(" ")
		.map((part) => part[0])
		.join("")
		.slice(0, 2)
		.toUpperCase();

	return (
		
					<section className="explore-page cosmic-page cosmic-page--home profile-page">
        <PageHeader
            title="Your profile"
            description="Manage your personal information and how others see you."
        />

        <div className="profile-card">
				<div className="profile-accent" />

				<div className="profile-card-content">
					<div className="profile-avatar">
						{user.avatarUrl ? (
							<img
								src={user.avatarUrl}
								alt={`${user.displayName}'s avatar`}
							/>
						) : (
							<span>{initials || "👋"}</span>
						)}
					</div>

					<div className="profile-identity">
						<h1>{user.displayName}</h1>
						<p className="profile-username">@{user.username}</p>
					</div>

					<div className="profile-bio">
						{user.bio ? (
							<p>{user.bio}</p>
						) : (
							<p className="profile-empty-bio">
								No bio yet. A little mystery is nice too ✨
							</p>
						)}
					</div>

					<div className="profile-details">
						<span className="profile-detail-item">
							<span aria-hidden="true">💬</span>
							Chappy member
						</span>
					</div>

					{isEditing ? (
						<form
							className="profile-edit-form"
							onSubmit={handleSubmit}
						>
							{error && (
								<p className="profile-form-error">{error}</p>
							)}

							<label>
								Display name
								<input
									type="text"
									name="displayName"
									value={formData.displayName}
									onChange={handleChange}
									maxLength={40}
									required
								/>
							</label>

							<label>
								Avatar URL
								<input
									type="url"
									name="avatarUrl"
									value={formData.avatarUrl}
									onChange={handleChange}
									placeholder="https://example.com/avatar.jpg"
								/>
							</label>

							<label>
								Bio
								<textarea
									name="bio"
									value={formData.bio}
									onChange={handleChange}
									maxLength={160}
									rows={4}
									placeholder="Tell us a little about yourself..."
								/>
								<span className="profile-character-count">
									{formData.bio.length}/160
								</span>
							</label>

							<div className="profile-form-actions">
								<button
									className="profile-cancel-button"
									type="button"
									onClick={handleCancel}
									disabled={isSaving}
								>
									Cancel
								</button>

								<button
									className="profile-save-button"
									type="submit"
									disabled={isSaving}
								>
									{isSaving ? "Saving..." : "Save changes"}
								</button>
							</div>
						</form>
					) : (
						<button
							className="profile-edit-button"
							type="button"
							onClick={handleEdit}
						>
							Edit profile
						</button>
					)}
				</div>
			</div>
		</section>
	);
}

export default ProfilePage;
