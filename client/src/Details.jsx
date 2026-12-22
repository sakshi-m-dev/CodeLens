function PathList({ title, color, paths, onSelect }) {
  return (
    <div>
      <h3>
        <span className="dot" style={{ background: color }} /> {title} ({paths.length})
      </h3>
      {paths.length === 0 ? (
        <p className="none">none</p>
      ) : (
        <ul className="links">
          {paths.map((path) => (
            <li key={path}>
              <button onClick={() => onSelect(path)}>{path}</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function Details({ file, model, onSelectPath }) {
  if (!file) return <p className="hint">Pick a file in the tree, or click a box in the graph.</p>;

  const isCode = model && file.path in model.importsOf;

  return (
    <div className="details">
      <h2>{file.path}</h2>
      <p>{file.size.toLocaleString()} bytes</p>
      {!model && <p className="hint">Open the Graph tab to see what this file connects to.</p>}
      {model && !isCode && <p className="hint">Not a code file, so it has no import links.</p>}
      {isCode && (
        <div className="link-lists">
          <PathList title="Imports" color="#6c7bff" paths={model.importsOf[file.path]} onSelect={onSelectPath} />
          <PathList title="Imported by" color="#4ade80" paths={model.importedBy[file.path] ?? []} onSelect={onSelectPath} />
        </div>
      )}
    </div>
  );
}
