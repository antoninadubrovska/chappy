
import { useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import { getConversations, type User } from "../api/users";
import { useAuthStore } from "../store/authStore";

type DirectMessageListProps = {
    onNavigate?: () => void;
};



export default function DirectMessageList({
    onNavigate,
}: DirectMessageListProps) {
    const user = useAuthStore((state) => state.user);
	const token = useAuthStore((state) => state.token);

    const [users, setUsers] = useState<User[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");



    useEffect(() => {
        if (!user || !token) {
            setUsers([]);
            setError("");
            return;
        }

        setLoading(true);
        setError("");

        getConversations(token)
            .then(setUsers)
            .catch((error) => {
                console.error(error);
                setError("Could not load conversations");
            })
            .finally(() => setLoading(false));
    }, [user?.userId, token]);

	if (!user) {
		return (
			<p className="sidebar-dm-prompt">
				<NavLink to="/login" onClick={onNavigate}>
					Log in to start messaging
				</NavLink>
			</p>
		);
	}

    if (loading) {
        return <p>Loading users...</p>;
    }

    if (error) {
        return <p>{error}</p>;
    }

    const recipients = users.filter(
        (recipient) => recipient.userId !== user.userId
    );

    if (recipients.length === 0) {
        return <p>No other users yet.</p>;
    }



    return (
        <>
            {recipients.map((recipient) => (
                <NavLink onClick={onNavigate}
                    key={recipient.userId}
                    to={`/dm/${encodeURIComponent(recipient.username)}`}
                >
                    {recipient.username}

                </NavLink>
            ))}
        </>
    );
}
