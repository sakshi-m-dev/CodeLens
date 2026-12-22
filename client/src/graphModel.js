// Turns the server's list of { path, imports } into things the UI needs
export function buildModel(files) {
  const importsOf = Object.create(null);
  const importedBy = Object.create(null);
  const edges = [];

  for (const file of files) {
    importsOf[file.path] = file.imports;
    for (const target of file.imports) {
      edges.push({ id: `${file.path} -> ${target}`, source: file.path, target });
      (importedBy[target] ||= []).push(file.path);
    }
  }

  // Files that take part in at least one link
  const connected = new Set(edges.flatMap((e) => [e.source, e.target]));
  return { files, edges, importsOf, importedBy, connected };
}

// The file itself, what it imports, and what imports it
export function relatedTo(model, path) {
  return new Set([path, ...(model.importsOf[path] ?? []), ...(model.importedBy[path] ?? [])]);
}
