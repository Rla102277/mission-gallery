interface HostedImage { id: string; filename?: string; uploaded?: string }

export interface Env {
  ASSETS: { fetch(req: Request | URL | string): Promise<Response> };
  DB: any; // D1Database
  IMAGES: {
    hosted: {
      list(o: { limit?: number; cursor?: string }): Promise<{ images: HostedImage[]; cursor?: string }>;
      upload(bytes: ArrayBuffer, o: { id?: string; filename?: string }): Promise<HostedImage>;
      image(id: string): { delete(): Promise<boolean>; details(): Promise<HostedImage | null> };
    };
  };
  CF_IMAGES_HASH: string;
  ADMIN_EMAILS: string;
  // Cloudflare Access: https://<team>.cloudflareaccess.com and the application's AUD tag
  TEAM_DOMAIN?: string;
  POLICY_AUD?: string;
  // Secrets
  ANTHROPIC_API_KEY?: string;
  ADOBE_CLIENT_ID?: string;
  ADOBE_CLIENT_SECRET?: string;
}

export function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers },
  });
}
