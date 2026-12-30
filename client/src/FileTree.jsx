import { FileIcon } from './Icons.jsx';

// Draws one folder level, then calls itself for each sub-folder
export default function FileTree({ node, selected, onSelect, colors, depth = 0 }) {
  return (
    <ul className={depth === 0 ? 'tree-root' : 'tree-branch'}>
      {[...node.folders].map(([name, child]) => {
        const folderColor = depth === 0 ? colors?.get(name) : undefined;
        return (
          <li key={name}>
            <details open={depth === 0 && node.folders.size <= 4}>
              <summary className="tree-folder">
                {folderColor ? (
                  <span className="dot" style={{ background: folderColor }} aria-hidden="true" />
                ) : (
                  <span className="folder-glyph" aria-hidden="true" />
                )}
                <span className="tree-label">{name}</span>
              </summary>
              <FileTree
                node={child}
                selected={selected}
                onSelect={onSelect}
                colors={colors}
                depth={depth + 1}
              />
            </details>
          </li>
        );
      })}
      {node.files.map((file) => {
        const rootDot = depth === 0 ? colors?.get('(root)') : undefined;
        return (
          <li key={file.path}>
            <button
              type="button"
              className={file.path === selected ? 'file active' : 'file'}
              onClick={() => onSelect(file)}
              title={file.path}
            >
              {rootDot && <span className="dot" style={{ background: rootDot }} aria-hidden="true" />}
              <FileIcon path={file.path} size={13} />
              <span className="tree-label">{file.name}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
