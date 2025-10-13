import express from "express";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const port = 8080;

// Serve static files from src and demo directories
app.use(express.static(path.join(__dirname, "src")));
app.use(express.static(path.join(__dirname, "demo")));

// Redirect root to demo/list.html
app.get("/", (_, res) => {
  res.redirect("/list.html");
});


app.listen(port, () => {
  console.log(`🚀 Server is running on http://localhost:${port}`);
});
