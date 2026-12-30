import { useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

let csrfToken = "";
export function setCsrfToken(value: string) {
  csrfToken = value;
}
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
export async function api<T>(
  path: string,
  options: { method?: string; body?: unknown; key?: string } = {},
): Promise<T> {
  const response = await fetch(`/api/v1${path}`, {
    method: options.method ?? "GET",
    credentials: "same-origin",
    headers: {
      ...(options.body !== undefined
        ? { "content-type": "application/json" }
        : {}),
      ...(csrfToken ? { "x-csrf-token": csrfToken } : {}),
      ...(options.key ? { "idempotency-key": options.key } : {}),
    },
    ...(options.body !== undefined
      ? { body: JSON.stringify(options.body) }
      : {}),
  });
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    if (response.status === 401 && path !== "/sessao")
      window.dispatchEvent(new Event("session-expired"));
    throw new ApiError(
      payload.message ?? "Não foi possível concluir. Tente novamente.",
      response.status,
    );
  }
  return response.status === 204 ? (undefined as T) : response.json();
}
export function useData<T>(path: string) {
  return useQuery<T>({ queryKey: [path], queryFn: () => api<T>(path) });
}
export function useCommand<T = unknown, B = unknown>(
  path: string | ((body: B) => string),
  method = "POST",
) {
  const cache = useQueryClient();
  const attempt = useRef<{ signature: string; key: string } | null>(null);
  return useMutation<T, Error, B>({
    mutationFn: (body) => {
      const url = typeof path === "function" ? path(body) : path;
      const signature = JSON.stringify([method, url, body]);
      if (attempt.current?.signature !== signature)
        attempt.current = { signature, key: crypto.randomUUID() };
      return api<T>(url, {
        method,
        ...(method !== "DELETE" ? { body } : {}),
        key: attempt.current.key,
      });
    },
    onSuccess: () => {
      attempt.current = null;
      void cache.invalidateQueries();
    },
  });
}
export interface Session {
  email: string;
  csrfToken: string;
}
export interface Party {
  name: string;
  date: string | null;
}
export interface Preferences {
  theme: "light" | "dark" | "system";
  noticeDays: number;
  visibleWidgets: string[];
  storageBytes?: number;
}
export interface Attachment {
  id: string;
  itemId: string;
  paymentId: string | null;
  refundId: string | null;
  kind: string;
  name: string;
  description: string;
  mime: string;
  size: number;
  previewSize: number;
  previewAvailable: boolean;
  createdAt: string;
}
export function uploadFile(
  file: File,
  fields: Record<string, string>,
  key: string,
  onProgress: (progress: number) => void,
): Promise<Attachment> {
  return new Promise((resolve, reject) => {
    const form = new FormData();
    for (const [name, value] of Object.entries(fields))
      if (value) form.append(name, value);
    form.append("file", file);
    const request = new XMLHttpRequest();
    request.open("POST", "/api/v1/anexos");
    request.setRequestHeader("x-csrf-token", csrfToken);
    request.setRequestHeader("idempotency-key", key);
    request.upload.onprogress = (event) => {
      if (event.lengthComputable)
        onProgress(Math.round((event.loaded / event.total) * 100));
    };
    request.onerror = () =>
      reject(
        new Error(
          "Falha no envio. Tente novamente para enviar somente o arquivo.",
        ),
      );
    request.onload = () => {
      let data: Attachment & { message?: string };
      try {
        data = JSON.parse(request.responseText);
      } catch {
        reject(
          new Error("O servidor não respondeu ao envio. Tente novamente."),
        );
        return;
      }
      if (request.status >= 200 && request.status < 300) resolve(data);
      else
        reject(new Error(data.message ?? "Não foi possível enviar o arquivo."));
    };
    request.send(form);
  });
}
