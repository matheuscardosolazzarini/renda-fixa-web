import { request as httpRequest, type IncomingHttpHeaders } from 'node:http';
import { APP_URL } from './servers';

export interface RawAnswer {
  status: number;
  headers: IncomingHttpHeaders;
  body: string;
}

/**
 * Pede o caminho exatamente como veio, com o `Host` dado, sem seguir redirecionamento: um cliente que normaliza a URL
 * mandaria outra coisa. Sem `host`, vai o de `RENDE_APP_URL`.
 */
export function rawGet(path: string, host?: string): Promise<RawAnswer> {
  const { hostname, port } = new URL(APP_URL);
  const headers = host === undefined ? {} : { Host: host };
  return new Promise((resolve, reject) => {
    const pending = httpRequest({ hostname, port, path, headers }, (response) => {
      const chunks: Buffer[] = [];
      response.on('data', (chunk: Buffer) => chunks.push(chunk));
      response.on('end', () => {
        resolve({
          status: response.statusCode ?? 0,
          headers: response.headers,
          body: Buffer.concat(chunks).toString('utf8'),
        });
      });
    });
    pending.on('error', reject);
    pending.end();
  });
}
