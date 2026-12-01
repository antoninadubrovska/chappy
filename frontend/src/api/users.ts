
// used for the general users list, and only contains public identity information.
export type User = {
	userId: string;
	username: string;
};

// full profile information we receive from the backend
export type UserProfile = {
	userId: string;
	username: string;
	displayName: string;
	avatarUrl?: string;
	bio?: string;
	createdAt?: string;
};

// the fields the user is allowed to change
export type UserProfileUpdate = {
	displayName: string;
	avatarUrl: string;
	bio: string;
};

export async function getUsers(): Promise<User[]> {
	const response = await fetch("/api/users");

	if (!response.ok) {
		throw new Error("Could not retrieve users");
	}

	return response.json();
}


export async function updateProfile(
	profile: UserProfileUpdate,
	token: string,
): Promise<UserProfile> {
	const response = await fetch("/api/users/me", {
		method: "PATCH",
		headers: {
			"Content-Type": "application/json",
			Authorization: `Bearer ${token}`,
		},
		body: JSON.stringify(profile),
	});

	if (!response.ok) {
		const error = await response.json().catch(() => null);
		throw new Error(error?.message || "Could not update profile");
	}

	return response.json();
}

export async function getConversations(token: string): Promise<User[]> {
    const response = await fetch("/api/messages/conversations", {
        headers: {
            Authorization: `Bearer ${token}`,
        },
    });

    if (!response.ok) {
        throw new Error("Could not retrieve conversations");
    }

    return response.json();
}