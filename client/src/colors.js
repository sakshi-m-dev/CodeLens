export const folderOf = (path) => (path.includes('/') ? path.split('/')[0] : '(root)');

// Warm and purple hues only. Blue and green are kept free for the
// "imports" and "imported by" arrows, so a box colour never looks like an arrow.
export const HUES = [28, 275, 52, 315, 355]; // orange, purple, yellow, magenta, red

// One colour per top-level folder, handed out in alphabetical order so the
// result is the same every time. Returns Map { "backend" => "hsl(...)" }.
export function folderColors(paths) {
  const folders = [...new Set(paths.map(folderOf))].sort();
  return new Map(folders.map((f, i) => [f, `hsl(${HUES[i % HUES.length]} 75% 65%)`]));
}
