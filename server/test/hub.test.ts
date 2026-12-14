import assert from 'node:assert/strict';
import { setTimeout as sleep } from 'node:timers/promises';
import { test } from 'node:test';
import type { ServerMessage } from '@ongea/shared';
import type { Summarizer } from '../src/ai/summarizer';
import type { Transcriber } from '../src/ai/transcriber';
import { Hub, type Connection, type HubOptions } from '../src/hub';

type Of<T extends ServerMessage['type']> = Extract<ServerMessage, { type: T }>;

class FakeConn implements Connection {
  sent: ServerMessage[] = [];
  audio: Buffer[] = [];
  /** Set to simulate a listener whose socket is backed up. */
  congested = false;

  constructor(readonly id: string) {}

  send(message: ServerMessage): void {
    this.sent.push(message);
  }

  sendAudio(frame: Buffer): boolean {
    if (this.congested) return false;
    this.audio.push(frame);
    return true;
  }

  all<T extends ServerMessage['type']>(type: T): Of<T>[] {
    return this.sent.filter((m): m is Of<T> => m.type === type);
  }

  last<T extends ServerMessage['type']>(type: T): Of<T> {
    const found = this.all(type).at(-1);
    assert.ok(found, `expected a "${type}" message, got: ${this.sent.map((m) => m.type).join(', ')}`);
    return found;
  }
}

function setup(options: Partial<HubOptions> = {}) {
  const hub = new Hub({ maxTalkMs: 5_000, historyLimit: 50, ...options });
  const connect = (id: string, channel?: string) => {
    const conn = new FakeConn(id);
    hub.connect(conn);
    if (channel) hub.handleMessage(id, { type: 'join', channel, name: id });
    return conn;
  };
  return { hub, connect };
}

/** 100 ms of audio. */
const frame = () => Buffer.alloc(3200, 1);

test('welcome advertises audio format and capabilities', () => {
  const { connect } = setup();
  const welcome = connect('alice').last('welcome');
  assert.equal(welcome.userId, 'alice');
  assert.equal(welcome.audio.sampleRate, 16_000);
  assert.equal(welcome.transcription, 'client');
  assert.equal(welcome.summaries, false);
});

test('joining returns the member list and tells the others', () => {
  const { connect } = setup();
  const alice = connect('alice', 'Ops');
  const bob = connect('bob', 'ops');

  assert.equal(bob.last('joined').channel, 'ops');
  assert.deepEqual(bob.last('joined').members.map((m) => m.name), ['alice', 'bob']);
  assert.deepEqual(alice.last('presence').members.map((m) => m.name), ['alice', 'bob']);
});

test('invalid channel or name is rejected', () => {
  const { hub, connect } = setup();
  const alice = connect('alice');
  hub.handleMessage('alice', { type: 'join', channel: 'has spaces!', name: 'alice' });
  hub.handleMessage('alice', { type: 'join', channel: 'ops', name: '   ' });
  assert.equal(alice.all('error').length, 2);
  assert.equal(alice.all('joined').length, 0);
});

test('only one person holds the floor, and only their audio is relayed', () => {
  const { hub, connect } = setup();
  const alice = connect('alice', 'ops');
  const bob = connect('bob', 'ops');
  const carol = connect('carol', 'other');

  hub.handleMessage('alice', { type: 'ptt_down' });
  hub.handleMessage('bob', { type: 'ptt_down' });

  const granted = alice.last('floor_granted');
  assert.equal(bob.last('floor_taken').transmissionId, granted.transmissionId);
  assert.equal(bob.last('floor_denied').holder.name, 'alice');

  hub.handleAudio('alice', frame());
  hub.handleAudio('bob', frame());

  assert.equal(bob.audio.length, 1, 'bob hears alice');
  assert.equal(alice.audio.length, 0, 'alice hears neither herself nor bob');
  assert.equal(carol.audio.length, 0, 'other channels hear nothing');
});

test('releasing the floor lets the next person talk and logs the transmission', () => {
  const { hub, connect } = setup();
  const alice = connect('alice', 'ops');
  const bob = connect('bob', 'ops');

  hub.handleMessage('alice', { type: 'ptt_down' });
  hub.handleAudio('alice', frame());
  hub.handleMessage('alice', { type: 'ptt_up' });

  assert.equal(alice.last('floor_released').reason, 'released');
  assert.equal(bob.last('floor_released').reason, 'released');
  assert.equal(bob.last('floor_released').logged, true);

  hub.handleMessage('bob', { type: 'ptt_down' });
  assert.ok(bob.last('floor_granted'));

  const history = connect('dave', 'ops').last('joined');
  assert.deepEqual(history.history.map((t) => t.speaker.name), ['alice']);
  assert.equal(history.floor?.holder.name, 'bob');
});

test('a tap with no audio is not logged', () => {
  const { hub, connect } = setup();
  const alice = connect('alice', 'ops');
  hub.handleMessage('alice', { type: 'ptt_down' });
  hub.handleMessage('alice', { type: 'ptt_up' });
  assert.equal(alice.last('floor_released').logged, false);
  assert.equal(connect('bob', 'ops').last('joined').history.length, 0);
});

test('the server takes the floor back after the talk limit', async () => {
  const { hub, connect } = setup({ maxTalkMs: 30 });
  const alice = connect('alice', 'ops');
  const bob = connect('bob', 'ops');

  hub.handleMessage('alice', { type: 'ptt_down' });
  await sleep(80);

  assert.equal(alice.last('floor_released').reason, 'timeout');
  hub.handleMessage('bob', { type: 'ptt_down' });
  assert.ok(bob.last('floor_granted'));
});

test('sending audio faster than real time ends the transmission', () => {
  const { hub, connect } = setup({ maxTalkMs: 1_000 });
  const alice = connect('alice', 'ops');
  const bob = connect('bob', 'ops');

  hub.handleMessage('alice', { type: 'ptt_down' });
  // 2.5 s of audio against a 1 s limit (plus 1 s of slack).
  for (let i = 0; i < 25; i += 1) hub.handleAudio('alice', frame());

  assert.equal(alice.last('floor_released').reason, 'timeout');
  assert.equal(bob.audio.length, 20);
});

test('disconnecting while talking frees the floor and updates presence', () => {
  const { hub, connect } = setup();
  connect('alice', 'ops');
  const bob = connect('bob', 'ops');

  hub.handleMessage('alice', { type: 'ptt_down' });
  hub.handleAudio('alice', frame());
  hub.disconnect('alice');

  assert.equal(bob.last('floor_released').reason, 'disconnected');
  assert.deepEqual(bob.last('presence').members.map((m) => m.name), ['bob']);
  hub.handleMessage('bob', { type: 'ptt_down' });
  assert.ok(bob.last('floor_granted'));
});

test('a congested listener loses frames without affecting the others', () => {
  const { hub, connect } = setup();
  connect('alice', 'ops');
  const bob = connect('bob', 'ops');
  const carol = connect('carol', 'ops');
  bob.congested = true;

  hub.handleMessage('alice', { type: 'ptt_down' });
  hub.handleAudio('alice', frame());
  hub.handleAudio('alice', frame());

  assert.equal(bob.audio.length, 0);
  assert.equal(carol.audio.length, 2);
  assert.equal(hub.stats().droppedAudioFrames, 2);
});

test('server transcription is broadcast and kept in the log', async () => {
  const heard: number[] = [];
  const transcriber: Transcriber = {
    async transcribe(pcm) {
      heard.push(pcm.length);
      return ' gate two is clear ';
    },
  };
  const { hub, connect } = setup({ transcriber });
  const alice = connect('alice', 'ops');
  const bob = connect('bob', 'ops');
  assert.equal(alice.last('welcome').transcription, 'server');

  hub.handleMessage('alice', { type: 'ptt_down' });
  for (let i = 0; i < 5; i += 1) hub.handleAudio('alice', frame());
  hub.handleMessage('alice', { type: 'ptt_up' });
  await sleep(10);

  assert.deepEqual(heard, [16_000]);
  assert.equal(bob.last('transcript').text, 'gate two is clear');
  assert.equal(alice.last('transcript').speaker.name, 'alice');
  assert.equal(connect('dave', 'ops').last('joined').history[0]?.transcript, 'gate two is clear');
});

test('a failing transcriber does not break the channel', async () => {
  const transcriber: Transcriber = {
    async transcribe() {
      throw new Error('provider down');
    },
  };
  const { hub, connect } = setup({ transcriber });
  const alice = connect('alice', 'ops');

  hub.handleMessage('alice', { type: 'ptt_down' });
  for (let i = 0; i < 5; i += 1) hub.handleAudio('alice', frame());
  hub.handleMessage('alice', { type: 'ptt_up' });
  await sleep(10);

  assert.equal(alice.all('transcript').length, 0);
  hub.handleMessage('alice', { type: 'ptt_down' });
  assert.equal(alice.all('floor_granted').length, 2);
});

test('without server transcription, only the speaker may transcribe their transmission, once', () => {
  const { hub, connect } = setup();
  const alice = connect('alice', 'ops');
  const bob = connect('bob', 'ops');

  hub.handleMessage('alice', { type: 'ptt_down' });
  hub.handleAudio('alice', frame());
  hub.handleMessage('alice', { type: 'ptt_up' });
  const { transmissionId } = alice.last('floor_released');

  hub.handleMessage('bob', { type: 'client_transcript', transmissionId, text: 'bob putting words in her mouth' });
  assert.equal(bob.all('transcript').length, 0);

  hub.handleMessage('alice', { type: 'client_transcript', transmissionId, text: 'heading to the gate' });
  hub.handleMessage('alice', { type: 'client_transcript', transmissionId, text: 'changed my mind' });
  assert.deepEqual(bob.all('transcript').map((t) => t.text), ['heading to the gate']);
});

function talk(hub: Hub, conn: FakeConn, text: string): void {
  hub.handleMessage(conn.id, { type: 'ptt_down' });
  hub.handleAudio(conn.id, frame());
  hub.handleMessage(conn.id, { type: 'ptt_up' });
  const { transmissionId } = conn.last('floor_released');
  hub.handleMessage(conn.id, { type: 'client_transcript', transmissionId, text });
}

test('catch-up streams a summary of the transcribed log to the person who asked', async () => {
  const requests: string[][] = [];
  const summarizer: Summarizer = {
    async summarize(request, onDelta) {
      requests.push(request.transmissions.map((t) => `${t.speaker.name}: ${t.transcript}`));
      onDelta(`For ${request.listener}: `);
      onDelta('gate is clear.');
    },
  };
  const { hub, connect } = setup({ summarizer });
  const alice = connect('alice', 'ops');
  const bob = connect('bob', 'ops');
  talk(hub, alice, 'gate two is clear');
  talk(hub, bob, 'copy that');

  const carol = connect('carol', 'ops');
  hub.handleMessage('carol', { type: 'catch_up' });
  await sleep(10);

  assert.deepEqual(requests, [['alice: gate two is clear', 'bob: copy that']]);
  assert.equal(carol.all('summary_delta').map((d) => d.text).join(''), 'For carol: gate is clear.');
  assert.equal(carol.last('summary_done').count, 2);
  assert.equal(alice.all('summary_delta').length, 0, 'summaries are private to the requester');

  hub.handleMessage('carol', { type: 'catch_up', since: Date.now() + 1000 });
  await sleep(10);
  assert.equal(carol.last('summary_done').count, 0);
  assert.equal(requests.length, 1, 'nothing to summarise means no model call');
});

test('catch-up reports when summaries are off or the model fails', async () => {
  const off = setup();
  const alice = off.connect('alice', 'ops');
  off.hub.handleMessage('alice', { type: 'catch_up' });
  assert.equal(alice.last('error').code, 'ai_unavailable');

  const failing = setup({
    summarizer: {
      async summarize() {
        throw new Error('secret internal detail');
      },
    },
  });
  const bob = failing.connect('bob', 'ops');
  talk(failing.hub, bob, 'hello');
  failing.hub.handleMessage('bob', { type: 'catch_up' });
  await sleep(10);
  assert.equal(bob.last('error').code, 'summary_failed');
  assert.doesNotMatch(bob.last('error').message, /secret/);
});

test('leaving mid-summary cancels the model call', async () => {
  let aborted = false;
  const summarizer: Summarizer = {
    summarize: (_request, _onDelta, signal) =>
      new Promise((_resolve, reject) => {
        signal.addEventListener('abort', () => {
          aborted = true;
          reject(new Error('aborted'));
        });
      }),
  };
  const { hub, connect } = setup({ summarizer });
  const alice = connect('alice', 'ops');
  talk(hub, alice, 'hello');
  hub.handleMessage('alice', { type: 'catch_up' });
  hub.disconnect('alice');
  await sleep(10);

  assert.equal(aborted, true);
  assert.equal(alice.all('error').length, 0);
});
