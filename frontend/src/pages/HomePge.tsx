import PageHeader from "../components/PageHeader";

function HomePage() {
    return (
		<section className="explore-page cosmic-page cosmic-page--home">
            <PageHeader
                title="Home"
                description="Welcome to your Chappy space."
            />

<div className="cosmic-welcome__stars" aria-hidden="true">
					✦　·　✧　·　✦
				</div>
				
        </section>
    );
}

export default HomePage;