import axios from "axios";
import path from "path";
import { promises as fs } from "fs";
import { getS3ClientForBucket } from "../config/awsConfig.js";

const baseUrl = (u) => String(u || "").split("?")[0];
const isS3 = (u) => /amazonaws\.com/.test(u);

const parseS3Url = (clean) => {
  const url = new URL(clean);
  if (url.hostname === "s3.amazonaws.com" || url.hostname.startsWith("s3.") || url.hostname.startsWith("s3-")) {
    const parts = url.pathname.split("/").filter(Boolean);
    return { bucket: parts[0], key: parts.slice(1).map((p) => decodeURIComponent(p)).join("/") };
  }
  return { bucket: url.hostname.split(".s3")[0], key: decodeURIComponent(url.pathname.substring(1)) };
};

const readS3 = async (clean) => {
  const { GetObjectCommand } = await import("@aws-sdk/client-s3");
  const { bucket, key } = parseS3Url(clean);
  const client = await getS3ClientForBucket(bucket, clean);
  const out = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
  const chunks = [];
  for await (const chunk of out.Body) chunks.push(chunk);
  return { buffer: Buffer.concat(chunks), contentType: out.ContentType || "" };
};

/** Reads a stored file (S3 URL or any http URL) into a Buffer. */
export const readStoredFile = async (fileUrl) => {
  const clean = baseUrl(fileUrl);
  if (isS3(clean)) return readS3(clean);
  const res = await axios.get(clean, { responseType: "arraybuffer", timeout: 30000 });
  return { buffer: Buffer.from(res.data), contentType: res.headers["content-type"] || "" };
};

/**
 * Reads a file we stored ourselves: our own S3 bucket, or the local uploads folder in dev.
 * Never fetches any other address, so it is safe for a URL that a user could have typed in.
 */
export const readOwnUpload = async (fileUrl) => {
  const clean = baseUrl(fileUrl);
  if (new URL(clean).hostname.endsWith(".amazonaws.com") || new URL(clean).hostname === "s3.amazonaws.com") {
    if (parseS3Url(clean).bucket !== process.env.AWS_S3_BUCKET_NAME) return null;
    return (await readS3(clean)).buffer;
  }
  const at = clean.indexOf("/uploads/");
  if (at < 0) return null;
  const root = path.resolve("uploads");
  const file = path.resolve(root, decodeURIComponent(clean.slice(at + "/uploads/".length)));
  if (!file.startsWith(root + path.sep)) return null;
  return fs.readFile(file);
};

/** MIME type from the file's first bytes; null when it is not an image. */
export const sniffImageType = (b) => {
  if (!b || b.length < 12) return null;
  if (b[0] === 0x89 && b.toString("latin1", 1, 4) === "PNG") return "image/png";
  if (b[0] === 0xff && b[1] === 0xd8) return "image/jpeg";
  if (b.toString("latin1", 0, 3) === "GIF") return "image/gif";
  if (b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP") return "image/webp";
  return null;
};
