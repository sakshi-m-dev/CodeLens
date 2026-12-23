import './env.js';
import { app } from './app.js';

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`CodeLens API on http://localhost:${PORT}`));
