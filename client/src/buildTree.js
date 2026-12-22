// Turns ["src/App.jsx", "README.md"] style paths into nested folders
export function buildTree(files) {
  const root = { folders: new Map(), files: [] };

  for (const file of files) {
    const parts = file.path.split('/');
    const name = parts.pop();
    let node = root;

    for (const part of parts) {
      if (!node.folders.has(part)) {
        node.folders.set(part, { folders: new Map(), files: [] });
      }
      node = node.folders.get(part);
    }
    node.files.push({ ...file, name });
  }
  return root;
}
