import { useState } from "react";
import { summarizeChannel, type ChannelSummaryResponse } from "../api/channels";

type ChannelSummaryProps = {
	channelId: string;
	token: string | null;
};

function ChannelSummary({ channelId, token }: ChannelSummaryProps) {
	const [summary, setSummary] = useState<ChannelSummaryResponse | null>(null);
	const [summarizing, setSummarizing] = useState(false);
	const [summaryError, setSummaryError] = useState("");

	async function handleSummarize() {
		if (!token) return;

		setSummarizing(true);
		setSummaryError("");

		try {
			const result = await summarizeChannel(channelId, token);
			setSummary(result);
		} catch (error) {
			setSummaryError(
				error instanceof Error
					? error.message
					: "Could not generate summary",
			);
		} finally {
			setSummarizing(false);
		}
	}

	return (
		<section className="channel-summary">
			<div className="channel-summary-header">
				<h2>AI conversation summary</h2>

				{/* <button
                    type="button"
                    onClick={handleSummarize}
                    disabled={!token || summarizing}
                > */}

				<button
					type="button"
					onClick={handleSummarize}
					disabled={!token || summarizing}
					className={summarizing ? "is-summarizing" : ""}
				>
					{summarizing
						? "Summarizing..."
						: summary
							? "Regenerate summary"
							: "Summarize conversation"}
				</button>
			</div>

			{!token && <p>Log in to generate an AI summary.</p>}

			{summaryError && <p className="summary-error">{summaryError}</p>}

			{summary && (
				<div className="summary-content">
					<p>Based on {summary.messageCount} messages</p>

					<section>
						<h3>Overview</h3>
						<p>{summary.summary.overview}</p>
					</section>

					{summary.summary.keyPoints.length > 0 && (
						<section>
							<h3>Key points</h3>
							<ul>
								{summary.summary.keyPoints.map(
									(point, index) => (
										<li key={index}>{point}</li>
									),
								)}
							</ul>
						</section>
					)}

					{summary.summary.decisions.length > 0 && (
						<section>
							<h3>Decisions</h3>
							<ul>
								{summary.summary.decisions.map(
									(decision, index) => (
										<li key={index}>{decision}</li>
									),
								)}
							</ul>
						</section>
					)}

					{summary.summary.actionItems.length > 0 && (
						<section>
							<h3>Action items</h3>
							<ul>
								{summary.summary.actionItems.map(
									(item, index) => (
										<li key={index}>
											{item.task}
											{item.assignedTo && (
												<span>
													{" "}
													— Assigned to:{" "}
													{item.assignedTo}
												</span>
											)}
										</li>
									),
								)}
							</ul>
						</section>
					)}
				</div>
			)}
		</section>
	);
}

export default ChannelSummary;
