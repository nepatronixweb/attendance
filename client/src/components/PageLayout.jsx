/**
 * Standard page shell: optional kicker, title, description, content, footer.
 */
export default function PageLayout({
  title,
  description,
  kicker,
  children,
  footer,
  className = '',
}) {
  const hasHeader = Boolean(kicker || title || description);

  return (
    <div className={`page ${className}`.trim()}>
      {hasHeader ? (
        <header className="page-header">
          {kicker ? <p className="page-header__kicker">{kicker}</p> : null}
          {title ? <h1 className="page-header__title">{title}</h1> : null}
          {description ? <p className="page-header__desc">{description}</p> : null}
        </header>
      ) : null}
      <div className="page-content">{children}</div>
      {footer ? <footer className="page-footer">{footer}</footer> : null}
    </div>
  );
}
