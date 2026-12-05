
type PageHeaderProps = {
    title: string;
    eyebrow?: string;
    description?: string;
};

function PageHeader({
    title,
    eyebrow = "YOUR CHAPPY COMMUNITY",
    description,
}: PageHeaderProps) {
    return (
        <header className="page-header">
            <p className="cosmic-eyebrow">{eyebrow}</p>
            <h1>{title}</h1>

            {description && (
                <p className="page-header__description">
                    {description}
                </p>
            )}
        </header>
    );
}

export default PageHeader;
