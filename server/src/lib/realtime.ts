import type { Response } from 'express';

/** Diffusion temps réel (Server-Sent Events) vers les tableaux de bord administrateur. */
type Client = { res: Response; orgId: number | null };
const clients = new Set<Client>();

export function subscribe(res: Response, orgId: number | null) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.write(`event: hello\ndata: {}\n\n`);
  const c: Client = { res, orgId };
  clients.add(c);
  const ping = setInterval(() => res.write(`: ping\n\n`), 25000);
  res.on('close', () => {
    clearInterval(ping);
    clients.delete(c);
  });
}

export function publish(orgId: number | null, event: string, data: Record<string, unknown>) {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const c of clients) {
    if (c.orgId === null || c.orgId === orgId) c.res.write(payload);
  }
}

export const realtimeClientCount = () => clients.size;
