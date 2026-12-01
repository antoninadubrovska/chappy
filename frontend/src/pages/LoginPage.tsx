import { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuthStore } from "../store/authStore";
import AuthForm from "../components/AuthForm";

function LoginPage() {
	const [username, setUsername] = useState("");
	const [password, setPassword] = useState("");
	const [error, setError] = useState("");
	const [isLoading, setIsLoading] = useState(false);

	const login = useAuthStore((state) => state.login);
	const navigate = useNavigate();
	const location = useLocation();

	async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
		event.preventDefault();
		setError("");
		setIsLoading(true);

		try {
			await login({ username, password });
			//navigate('/')
			const from = location.state?.from || "/";
			navigate(from, { replace: true });
		} catch (error) {
			setError(
				error instanceof Error ? error.message : "Could not log in",
			);
		} finally {
			setIsLoading(false);
		}
	}

	return (
		<AuthForm
			title="Welcome back"
			description="Log in to continue your Chappy journey"
			submitLabel="Log in"
			loadingLabel="Logging in..."
			error={error}
			success={
				location.state?.registered
					? "Your account has been created! You can now log in."
					: undefined
			}
			isLoading={isLoading}
			onSubmit={handleSubmit}
			footer={
                <p>
                    New to Chappy?{" "}
                    <Link to="/register">Create an account</Link>
                </p>
            }
		>
			<div className="cosmic-auth__field">
			<label htmlFor="username">Username</label>
			<input
				id="username"
				type="text"
				value={username}
				onChange={(event) => setUsername(event.target.value)}
				required
			/>


			</div>


			<div className="cosmic-auth__field">
			<label htmlFor="password">Password</label>
			<input
				id="password"
				type="password"
				value={password}
				onChange={(event) => setPassword(event.target.value)}
				required
			/>
			</div>

		</AuthForm>
	);
}

export default LoginPage;
