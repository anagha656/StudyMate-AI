import './Card.css';

export function Card({
  title,
  subtitle,
  action,
  interactive = false,
  className = '',
  children,
}) {
  return (
    <section
      className={`card ${interactive ? 'card--interactive' : ''} ${className}`.trim()}
    >
      {(title || subtitle || action) && (
        <header className="card__header">
          <div>
            {title && <h3 className="card__title">{title}</h3>}
            {subtitle && <p className="card__subtitle">{subtitle}</p>}
          </div>
          {action && <div className="card__action">{action}</div>}
        </header>
      )}
      <div className="card__body">{children}</div>
    </section>
  );
}
