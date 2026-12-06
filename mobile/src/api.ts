import { Directory, File, Paths, UploadType } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

export const defaultServer = process.env.EXPO_PUBLIC_API_URL ?? "";

/** Filled by the session. Every request uses it. */
export const connection = { server: defaultServer, token: null as string | null, onExpired: () => {} };

const headers = (): Record<string, string> => (connection.token ? { Authorization: `Bearer ${connection.token}` } : {});
export const fileSource = (id: string) => ({ uri: `${connection.server}/api/files/${id}`, headers: headers() });

function read<T>(status: number, text: string, path: string): T {
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    // Not JSON. The status code decides what happens next.
  }
  if (status >= 200 && status < 300) return data as T;
  if (status === 401 && path !== "auth/login") connection.onExpired();
  const problem = data as { title?: string; code?: string } | null;
  throw new ApiError(status, problem?.code ?? "error", problem?.title ?? "Something went wrong. Please try again.");
}

const offline = () => new ApiError(0, "offline", "Could not reach the server. Check your connection and the server address.");

export async function api<T>(path: string, method = "GET", body?: object): Promise<T> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 20_000);
  let status: number;
  let text: string;
  try {
    const response = await fetch(`${connection.server}/api/${path}`, {
      method,
      headers: { ...headers(), ...(body && { "Content-Type": "application/json" }) },
      body: body && JSON.stringify(body),
      signal: abort.signal,
    });
    status = response.status;
    text = await response.text();
  } catch {
    throw offline();
  } finally {
    clearTimeout(timer);
  }
  return read<T>(status, text, path);
}

export async function upload(uri: string): Promise<string> {
  let result;
  try {
    result = await new File(uri).upload(`${connection.server}/api/files`, { uploadType: UploadType.MULTIPART, fieldName: "file", mimeType: "image/jpeg", headers: headers() });
  } catch {
    throw offline();
  }
  return read<{ id: string }>(result.status, result.body, "files").id;
}

/** Downloads a PDF and opens the share sheet, where it can be viewed, saved or sent. */
export async function sharePdf(path: string, name: string) {
  if (Platform.OS === "web") throw new ApiError(0, "unsupported", "Downloads work in the phone app.");
  const folder = new Directory(Paths.cache, "reports");
  folder.create({ idempotent: true, intermediates: true });
  const target = new File(folder, name);
  if (target.exists) target.delete();
  let file;
  try {
    file = await File.downloadFileAsync(`${connection.server}/api/${path}`, target, { headers: headers() });
  } catch {
    throw new ApiError(0, "download", "The PDF could not be downloaded.");
  }
  await Sharing.shareAsync(file.uri, { mimeType: "application/pdf", UTI: "com.adobe.pdf" });
}
