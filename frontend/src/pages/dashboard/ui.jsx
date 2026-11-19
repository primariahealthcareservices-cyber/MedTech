export function Card({ title, action, children, className = "" }) {
  return (
    <div className={`card ${className}`}>
      {(title || action) && (
        <div className="flex-between mb-16">
          <h3 className="page-title" style={{ fontSize: '18px', marginBottom: 0 }}>{title}</h3>
          {action}
        </div>
      )}
      {children}
    </div>
  );
}

export function Stat({ label, value, sub, tone = "primary" }) {
  return (
    <div className="stat-card">
      <div className="stat-label">{label}</div>
      <div className={`stat-value ${tone}`}>{value}</div>
      {sub && <div className="text-muted" style={{ marginTop: '4px' }}>{sub}</div>}
    </div>
  );
}

export function Button({ variant = "primary", className = "", ...props }) {
  const v = { primary: "btn-primary", secondary: "btn-secondary", danger: "btn-danger" }[variant];
  return <button {...props} className={`${v} ${className}`} />;
}

export function Table({ columns, rows, empty = "No records", keyField = "id" }) {
  return (
    <div className="table-wrap mt-16">
      <table>
        <thead>
          <tr>{columns.map((c) => <th key={c.key}>{c.label}</th>)}</tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr><td colSpan={columns.length} className="empty">{empty}</td></tr>
          )}
          {rows.map((r, i) => (
            <tr key={r[keyField] ?? i}>
              {columns.map((c) => (
                <td key={c.key}>
                  {c.render ? c.render(r) : r[c.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Badge({ children, tone = "gray" }) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}