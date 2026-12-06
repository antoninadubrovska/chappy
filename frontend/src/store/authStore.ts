
import { create } from "zustand";
import {
	login as loginRequest,
	logoutRequest,
	getCurrentUser,
	type AuthUser,
	type LoginCredentials,
} from "../api/auth";

type AuthState = {
	user: AuthUser | null;
	isInitializing: boolean;
	isLoading: boolean;
	isAuthenticated: boolean;
	initialize: () => Promise<void>;
	login: (credentials: LoginCredentials) => Promise<void>;
	logout: () => Promise<void>;
	updateUser: (user: AuthUser) => void;
	clearAuthState: () => void;
};

export const useAuthStore = create<AuthState>((set) => ({
	user: null,
	isInitializing: true,
	isLoading: false,
	isAuthenticated: false,

	// Restore the session when the application starts.
	initialize: async () => {
		try {
			const user = await getCurrentUser();

			set({
				user,
				isAuthenticated: true,
			});
		} catch {
			// No valid session: continue as a guest.
			set({
				user: null,
				isAuthenticated: false,
			});
		} finally {
			set({ isInitializing: false });
		}
	},

	login: async (credentials) => {
		set({ isLoading: true });

		try {
			await loginRequest(credentials);

			// The browser now has the cookie.
			const user = await getCurrentUser();

			set({
				user,
				isAuthenticated: true,
			});
		} finally {
			set({ isLoading: false });
		}
	},

	logout: async () => {
		try {
			await logoutRequest();
		} finally {
			set({
				user: null,
				isAuthenticated: false,
			});
		}
	},

	clearAuthState: () =>
		set({
			user: null,
			isAuthenticated: false,
			isLoading: false,
		}),

	updateUser: (user) => set({ user }),
}));
