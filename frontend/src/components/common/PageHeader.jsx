export default function PageHeader({ title, actions }) {
  return (
    <div className="page-header">
      <h1 className="page-title">{title}</h1>
      {actions && <div className="flex gap-8">{actions}</div>}
    </div>
  );
}