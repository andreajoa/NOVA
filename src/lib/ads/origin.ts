// Match the host that stores the browser's preview and OAuth state cookies.
// Never build a callback from an arbitrary forwarded host.
export function novaOrigin(req: Request) {
  const url = new URL(req.url);
  const host = [req.headers.get("x-forwarded-host"), req.headers.get("host"), url.host]
    .find((value) => value === "www.novvideos.online" || value === "novvideos.online");
  return host ? `https://${host}` : new URL(process.env.NEXT_PUBLIC_APP_URL || url.origin).origin;
}
