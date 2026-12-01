
import { Link } from "react-router-dom";

function Welcome() {
	return (
		<section className="cosmic-page cosmic-page--profile cosmic-welcome">
			<div className="cosmic-card cosmic-welcome__card">
				<div className="cosmic-welcome__stars" aria-hidden="true">
					✦　·　✧　·　✦
				</div>

				<div className="cosmic-welcome__icon" aria-hidden="true">
					☾
				</div>

				<p className="cosmic-eyebrow cosmic-welcome__eyebrow">
					YOUR CHAPPY SPACE
				</p>

				<h1>Your space awaits</h1>

				<p className="cosmic-welcome__description">
					Sign in to personalise your profile, connect with people,
					and join conversations across Chappy.
				</p>

				<div className="cosmic-welcome__actions">
					<Link to="/login" className="cosmic-button">
						Log in
					</Link>

					<Link
						to="/register"
						className="cosmic-button cosmic-button--secondary"
					>
						Create account
					</Link>
				</div>

				<p className="cosmic-welcome__footer">
					Your corner of the universe is waiting ✨
				</p>
			</div>
		</section>
	);
}

export default Welcome;
