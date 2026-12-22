// Send a request to the Python backend. Throws an Error with a message for the user.
export async function send(path, options) {
  let response;
  try {
    response = await fetch(path, { method: "POST", ...options });
  } catch {
    throw new Error("Could not send the request. Check that the backend is running, then choose your file again.");
  }
  if (response.ok) return response;
  const body = await response.json().catch(() => ({}));
  const known = typeof body.detail === "string";
  throw new Error(known ? body.detail : "The server did not respond properly. Is the backend running?");
}
