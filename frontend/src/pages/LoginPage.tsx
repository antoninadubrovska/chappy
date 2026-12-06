
import { useState, useEffect } from "react";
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

	// Temporary diagnostic: check whether LoginPage is remounted.
	useEffect(() => {
		console.log("LoginPage MOUNTED");

		return () => {
			console.log("LoginPage UNMOUNTED");
		};
	}, []);

	// Temporary diagnostic: observe error state changes.
	useEffect(() => {
		console.log("LoginPage error state:", JSON.stringify(error));
	}, [error]);

	async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
		event.preventDefault();

		console.log("LOGIN SUBMIT HANDLER FIRED");

		setError("");
		setIsLoading(true);

		try {
			await login({ username, password });

			const from = location.state?.from || "/";
			navigate(from, { replace: true });
		} catch (error) {
			const message =
				error instanceof Error ? error.message : "Could not log in";

			console.log("Setting login error to:", message);
			setError(message);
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
					New to Chappy? <Link to="/register">Create an account</Link>
				</p>
			}
		>
			<div className="cosmic-auth__field">
				<label htmlFor="username">Username</label>
				<input
					id="username"
					type="text"
					value={username}
					onChange={(event) => {
						setUsername(event.target.value);
						setError("");
					}}
					required
				/>
			</div>

			<div className="cosmic-auth__field">
				<label htmlFor="password">Password</label>
				<input
					id="password"
					type="password"
					value={password}
					onChange={(event) => {
						setPassword(event.target.value);
						setError("");
					}}
					required
				/>
			</div>
		</AuthForm>
	);
}

export default LoginPage;
