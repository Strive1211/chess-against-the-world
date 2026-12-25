import { config } from "dotenv";

const mainEnv = config({
  path: ".env.local",
  processEnv: {},
  quiet: true,
});

const testEnv = config({
  path: ".env.test.local",
  processEnv: {},
  quiet: true,
});

const mainUrl = mainEnv.parsed?.DATABASE_URL;
const testUrl = testEnv.parsed?.DATABASE_URL;

if (!mainUrl || !testUrl) {
  throw new Error(
    "Missing main or test database connection string."
  );
}

const getEndpoint = (url: string) =>
  new URL(url).hostname.replace("-pooler.", ".");

if (getEndpoint(mainUrl) === getEndpoint(testUrl)) {
  throw new Error(
    "Safety check failed: test and main database endpoints match."
  );
}

process.env.DATABASE_URL = testUrl;