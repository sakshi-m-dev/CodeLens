// Draws one folder level, then calls itself for each sub-folder
export default function FileTree({ node, selected, onSelect }) {
  return (
    <ul>
      {[...node.folders].map(([name, child]) => (
        <li key={name}>
          <details>
            <summary>{name}</summary>
            <FileTree node={child} selected={selected} onSelect={onSelect} />
          </details>
        </li>
      ))}
      {node.files.map((file) => (
        <li key={file.path}>
          <button
            className={file.path === selected ? 'file active' : 'file'}
            onClick={() => onSelect(file)}
          >
            {file.name}
          </button>
        </li>
      ))}
    </ul>
  );
}
