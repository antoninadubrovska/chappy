import { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
// import { getChannels, type Channel } from "../api/channels";
import { useAuthStore } from "../store/authStore";
import DirectMessageList from "./DirectMessageList";
import ChannelList from "./ChannelList";

function Sidebar() {
	const [isOpen, setIsOpen] = useState(false);

	const user = useAuthStore((state) => state.user);
	const logout = useAuthStore((state) => state.logout);
	const navigate = useNavigate();

	function closeSidebar() {
		setIsOpen(false);
	}

	function handleLogout() {
		logout();
		closeSidebar();
		navigate("/");
	}

	// useEffect(() => {
	// 	getChannels()
	// 		.then(setChannels)
	// 		.catch((error) => {
	// 			console.error(error);
	// 			setError("Could not load channels");
	// 		});
	// }, []);

	return (
		<>
			<header className="mobile-header">
				<h2>Chappy</h2>

				<button
					type="button"
					onClick={() => setIsOpen(!isOpen)}
					aria-label={isOpen ? "Close menu" : "Open menu"}
				>
					{isOpen ? "✕" : "☰"}
				</button>
			</header>

			{isOpen && (
				<div className="sidebar-overlay" onClick={closeSidebar} />
			)}

			<aside className={`sidebar ${isOpen ? "open" : ""}`}>
				<h2 className="logo">Chappy</h2>

				<nav className="main-nav">
					<NavLink to="/" onClick={closeSidebar}>
						Home
					</NavLink>

					<NavLink to="/moreChannels" onClick={closeSidebar}>
						Explore
					</NavLink>
				</nav>

				{/* <section className="sidebar-section">
					<h3>Channels</h3>

					{error && <p>{error}</p>}

					{channels.map((channel) => (
						<NavLink
							key={channel.channelId}
							to={`/channel/${channel.channelId}`}
							onClick={closeSidebar}
						>
							# {channel.name} {channel.isLocked && "🔑"}
						</NavLink>
					))}
				</section> */}

				<section className="sidebar-section">
					<h3>Channels</h3>
					<ChannelList onNavigate={closeSidebar} />
				</section>

				<section className="sidebar-section">
					<h3>DMs</h3>
					<DirectMessageList onNavigate={closeSidebar} />
				</section>

				{/* Account section stays at the bottom */}
				<section className="sidebar-account">
					{user ? (
						<>
							<p className="sidebar-greeting">
								Hi, {user.username}
							</p>

							<NavLink to="/userProfile" onClick={closeSidebar}>
								{user.username}'s profile
							</NavLink>

							<button
								type="button"
								className="sidebar-account-link"
								onClick={handleLogout}
							>
								Log out
							</button>
						</>
					) : (
						<>
							<NavLink to="/login" onClick={closeSidebar}>
								Log in
							</NavLink>

							<NavLink to="/register" onClick={closeSidebar}>
								Register
							</NavLink>
						</>
					)}
				</section>
			</aside>
		</>
	);
}

export default Sidebar;
