export default function Table({ columns, rows, loading, emptyText, keyField = 'id' }) {
  if (loading) return <div className="table-wrap"><div className="loading">Loading…</div></div>;
  
  // ✅ FIX: Explicitly check if rows is an array before trying to use it
  if (!Array.isArray(rows) || rows.length === 0) {
    return <div className="table-wrap"><div className="empty">{emptyText || 'No records found'}</div></div>;
  }

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key} style={c.width ? { width: c.width } : undefined}>{c.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={row[keyField] ?? i}>
              {columns.map((c) => (
                <td key={c.key}>{c.render ? c.render(row) : row[c.key]}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}