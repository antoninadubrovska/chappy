
export type LoginCredentials = {
    username: string
    password: string
}

export type RegistrationData = {
    username: string
    displayName: string
    password: string
}

export type AuthUser = {
	userId: string;
	username: string;
	displayName: string;
	avatarUrl?: string;
	bio?: string;
	createdAt?: string;
  };

  // Login: backend sets the HttpOnly cookie.
export async function login(credentials: LoginCredentials): Promise<void> {
    const response = await fetch("/api/users/login", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify(credentials),
    });

    if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(result?.message || "Invalid username or password");
    }
}




// Registration: create a new user
export async function register(data: RegistrationData): Promise<AuthUser> {
	// 	create a new account
    const response = await fetch('/api/users/register', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(data)
    })

    if (!response.ok) {
        const result = await response.json()
        throw new Error(result.message || 'Could not register user')
    }

    return response.json()
}

// Get the currently authenticated user's profile using the cookie.
export async function getCurrentUser(): Promise<AuthUser> {
    const response = await fetch("/api/users/me", {
        credentials: "include",
    });

    if (!response.ok) {
        throw new Error("Could not retrieve user profile");
    }

    return response.json();
}

// Logout: ask the backend to clear the authentication cookie.
export async function logoutRequest(): Promise<void> {
    const response = await fetch("/api/users/logout", {
        method: "POST",
        credentials: "include",
    });

    if (!response.ok) {
        throw new Error("Could not log out");
    }
}