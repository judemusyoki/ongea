import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { WebSocket } from 'ws';
import type { ClientMessage, ServerMessage } from '@ongea/shared';
import { createApp, type App } from '../src/app';

type Of<T extends ServerMessage['type']> = Extract<ServerMessage, { type: T }>;

let app: App;
let port: number;

before(async () => {
  app = createApp({ maxTalkMs: 5_000, historyLimit: 50, heartbeatMs: 15_000, maxBufferedBytes: 64 * 1024 });
  await new Promise<void>((resolve) => app.server.listen(0, resolve));
  port = (app.server.address() as AddressInfo).port;
});

after(() => app.close());

/** A real WebSocket client that queues what it receives. */
class Client {
  private readonly messages: ServerMessage[] = [];
  private readonly audio: Buffer[] = [];
  private wake: (() => void) | null = null;

  private constructor(readonly ws: WebSocket) {
    ws.on('message', (data, isBinary) => {
      if (isBinary) this.audio.push(data as Buffer);
      else this.messages.push(JSON.parse(data.toString()) as ServerMessage);
      this.wake?.();
    });
  }

  static async open(): Promise<Client> {
    const ws = new WebSocket(`ws://localhost:${port}/ws`);
    const client = new Client(ws);
    await new Promise((resolve, reject) => ws.once('open', resolve).once('error', reject));
    return client;
  }

  send(message: ClientMessage): void {
    this.ws.send(JSON.stringify(message));
  }

  private async take<T>(queue: T[], match: (item: T) => boolean, what: string): Promise<T> {
    const deadline = Date.now() + 2_000;
    for (;;) {
      const index = queue.findIndex(match);
      if (index >= 0) return queue.splice(index, 1)[0]!;
      const remaining = deadline - Date.now();
      assert.ok(remaining > 0, `timed out waiting for ${what}`);
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, remaining);
        this.wake = () => {
          clearTimeout(timer);
          resolve();
        };
      });
    }
  }

  next<T extends ServerMessage['type']>(type: T): Promise<Of<T>> {
    return this.take(this.messages, (m) => m.type === type, `"${type}"`) as Promise<Of<T>>;
  }

  nextAudio(): Promise<Buffer> {
    return this.take(this.audio, () => true, 'an audio frame');
  }
}

test('two clients talk over a real socket', async () => {
  const alice = await Client.open();
  const bob = await Client.open();
  await alice.next('welcome');
  await bob.next('welcome');

  alice.send({ type: 'join', channel: 'ops', name: 'Alice' });
  await alice.next('joined');
  bob.send({ type: 'join', channel: 'ops', name: 'Bob' });
  const joined = await bob.next('joined');
  assert.deepEqual(joined.members.map((m) => m.name), ['Alice', 'Bob']);
  assert.equal((await alice.next('presence')).members.length, 2);

  alice.send({ type: 'ptt_down' });
  const granted = await alice.next('floor_granted');
  assert.equal((await bob.next('floor_taken')).holder.name, 'Alice');

  bob.send({ type: 'ptt_down' });
  assert.equal((await bob.next('floor_denied')).holder.name, 'Alice');

  const pcm = Buffer.from(Int16Array.from({ length: 320 }, (_, i) => i * 100).buffer);
  alice.ws.send(pcm);
  assert.deepEqual(await bob.nextAudio(), pcm);

  alice.send({ type: 'ptt_up' });
  assert.equal((await bob.next('floor_released')).transmissionId, granted.transmissionId);

  const channels = (await (await fetch(`http://localhost:${port}/api/channels`)).json()) as unknown;
  assert.deepEqual(channels, [{ name: 'ops', members: 2, talking: null }]);

  // Dropping the connection is noticed without a "leave".
  alice.ws.terminate();
  assert.deepEqual((await bob.next('presence')).members.map((m) => m.name), ['Bob']);
  bob.ws.close();
});

test('malformed messages get an error and the connection survives', async () => {
  const client = await Client.open();
  await client.next('welcome');

  client.ws.send('not json');
  assert.equal((await client.next('error')).code, 'bad_message');
  client.ws.send(JSON.stringify({ type: 'join', channel: 42 }));
  assert.equal((await client.next('error')).code, 'bad_message');
  client.send({ type: 'ptt_down' });
  assert.equal((await client.next('error')).code, 'not_in_channel');

  client.send({ type: 'join', channel: 'solo', name: 'Sam' });
  assert.equal((await client.next('joined')).channel, 'solo');
  client.ws.close();
});

test('health endpoint reports live counts', async () => {
  const health = (await (await fetch(`http://localhost:${port}/health`)).json()) as { status: string };
  assert.equal(health.status, 'ok');
});
