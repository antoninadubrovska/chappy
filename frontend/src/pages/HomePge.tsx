import PageHeader from "../components/PageHeader";
import { Link } from "react-router-dom";

function HomePage() {
    return (
        <section className="explore-page cosmic-page cosmic-page--home">
            <PageHeader
                title="Home"
                description="Welcome to your Chappy space."
            />

            <div className="cosmic-card cosmic-welcome__card home-welcome">
                <div
                    className="cosmic-welcome__stars"
                    aria-hidden="true"
                >
                    ✦　·　✧　·　✦
                </div>

                <div className="cosmic-welcome__icon" aria-hidden="true">
                    ✦
                </div>

                <p className="cosmic-eyebrow cosmic-welcome__eyebrow">
                    YOUR COMMUNITY STARTS HERE
                </p>

                <h1>Welcome to Chappy!</h1>

                <p className="cosmic-welcome__description">
                    Your space to connect, chat and be part of a community.
                    Discover interesting channels, join conversations
                    and meet new people.
                </p>

                <div className="cosmic-welcome__actions">
                    <Link
                        to="/moreChannels"
                        className="cosmic-button"
                    >
                        Explore the community
                    </Link>
                </div>
            </div>
        </section>

    );
}

export default HomePage;