import express from "express";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const port = 8080;

// Serve static files from src directory
app.use(express.static(path.join(__dirname, "src")));

// Redirect root to forms.html
app.get("/", (_, res) => {
  res.redirect("/forms/list.html");
});

app.get("/forms", (_, res) => {
  res.redirect("/forms/list.html");
});

app.listen(port, () => {
  console.log(`🚀 Server is running on http://localhost:${port}`);
});
