import { Outlet } from "react-router-dom";
import Sidebar from "./components/Sidebar";

function App() {
	return (
		<div className="app">

			<Sidebar />

			<main className="main-content cosmic-background">
				<Outlet />
			</main>
		</div>
	);
}

export default App;
