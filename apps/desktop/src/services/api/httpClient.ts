
export async function httpClient<T>(
  url: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch(url, options);

  if (!response.ok) {
    throw new Error(
      `HTTP Error: ${response.status} ${response.statusText}`,
    );
  }

  return (await response.json()) as T;
}
