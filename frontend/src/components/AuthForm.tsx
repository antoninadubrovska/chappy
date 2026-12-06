import type { ReactNode, SubmitEventHandler } from 'react'

type AuthFormProps = {
    title: string
    description: string
    submitLabel: string
    loadingLabel: string
    error: string
	success?: string;
    isLoading: boolean
    onSubmit: SubmitEventHandler<HTMLFormElement>
    children: ReactNode
	footer?: ReactNode;
}

function AuthForm({
    title,
    description,
    submitLabel,
    loadingLabel,
    error,
    success,
    isLoading,
    onSubmit,
    children,
	footer,
}: AuthFormProps) {

	console.log("AuthForm received error:", JSON.stringify(error));

    return (
        <main className="cosmic-page cosmic-page--auth">
            <section className="cosmic-card cosmic-auth-card">
                <div
                    className="cosmic-welcome__stars"
                    aria-hidden="true"
                >
                    ✦　·　✧　·　✦
                </div>

                <div
                    className="cosmic-welcome__icon"
                    aria-hidden="true"
                >
                    ☾
                </div>

                <p className="cosmic-eyebrow cosmic-auth__eyebrow">
                    YOUR CHAPPY SPACE
                </p>

                <h1>{title}</h1>
                <p className="cosmic-auth__description">
                    {description}
                </p>

                <form className="cosmic-auth__form" onSubmit={onSubmit}>
                    {children}

                    {success && (
                        <p className="cosmic-auth__success" role="status">
                            {success}
                        </p>
                    )}

                    {error && (
                        <p className="cosmic-auth__error" role="alert">
                            {error}
                        </p>
                    )}

                    <button
                        type="submit"
                        className="cosmic-button cosmic-auth__submit"
                        disabled={isLoading}
                    >
                        {isLoading ? loadingLabel : submitLabel}
                    </button>
                </form>

                {footer && (
                    <div className="cosmic-auth__footer">
                        {footer}
                    </div>
                )}
            </section>
        </main>
    )
}

export default AuthForm