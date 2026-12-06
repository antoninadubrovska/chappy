
import { StrictMode, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router-dom'
import { router } from './router/router'
import { useAuthStore } from "./store/authStore";
import './index.css'

function App() {
    const initialize = useAuthStore((state) => state.initialize);
    const isInitializing = useAuthStore(
		(state) => state.isInitializing,
	);

    useEffect(() => {
        void initialize();
    }, [initialize]);

    // Wait until the session check finishes before rendering the app.
    if (isInitializing) {
        return <div>Loading Chappy...</div>;
    }

    return <RouterProvider router={router} />;
}


// TODO StrictMode: React may run the initialization effect twice in development
createRoot(document.getElementById('root')!).render(
    <StrictMode>
        {/* <RouterProvider router={router} /> */}
		<App />
    </StrictMode>,
)