import { INestApplication } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { mkdtemp, rm } from 'node:fs/promises';
import { createECDH, randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Connection } from 'mongoose';
import { io, Socket } from 'socket.io-client';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/main';

jest.setTimeout(30_000);

type Account = {
  access_token: string;
  refresh_token: string;
  user: { _id: string };
};

function bodyAs<T>(response: { body: unknown }) {
  return response.body as T;
}

describe('Pulse API and Socket.IO', () => {
  let app: INestApplication<App>;
  let db: Connection;
  let uploadDir: string;
  let alice: Account;
  let bob: Account;
  let eve: Account;
  let direct: string;
  let sent: string;
  let bobSocket: Socket;
  const sockets: Socket[] = [];
  const auth = (account: Account) => ({
    Authorization: 'Bearer ' + account.access_token,
  });

  function event<T>(socket: Socket, name: string): Promise<T> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error('Timed out waiting for ' + name)),
        3000,
      );
      socket.once(name, (value: T) => {
        clearTimeout(timer);
        resolve(value);
      });
    });
  }

  beforeAll(async () => {
    const mongo = new URL(
      process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017',
    );
    mongo.pathname = '/pulse_e2e_' + randomUUID().replaceAll('-', '');
    process.env.MONGO_URI = mongo.toString();
    process.env.JWT_SECRET = randomUUID() + randomUUID();
    process.env.MEDIA_ENCRYPTION_KEY = '';
    process.env.REDIS_DISABLED = 'true';
    uploadDir = await mkdtemp(join(tmpdir(), 'pulse-e2e-'));
    process.env.UPLOAD_DIR = uploadDir;

    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = module.createNestApplication({ bodyParser: false });
    await configureApp(app);
    await app.listen(0, '127.0.0.1');
    db = app.get<Connection>(getConnectionToken());
    await Promise.all(Object.values(db.models).map((model) => model.init()));
    const http = request(app.getHttpServer());
    async function register(username: string) {
      const response = await http
        .post('/api/auth/register')
        .send({
          username,
          email: username + '@example.test',
          password: 'test-password',
        })
        .expect(201);
      return bodyAs<Account>(response);
    }
    [alice, bob, eve] = await Promise.all(
      ['alice', 'bob', 'eve'].map(register),
    );
    bobSocket = io(await app.getUrl(), {
      auth: { token: bob.access_token },
      autoConnect: false,
    });
    sockets.push(bobSocket);
    const connected = event(bobSocket, 'connect');
    bobSocket.connect();
    await connected;
  });

  afterAll(async () => {
    sockets.forEach((socket) => socket.disconnect());
    if (db?.name?.startsWith('pulse_e2e_')) await db.dropDatabase();
    if (app) await app.close();
    if (uploadDir) await rm(uploadDir, { recursive: true, force: true });
  });

  it('checks health, validates login, and keeps refresh credentials out of session lists', async () => {
    const http = request(app.getHttpServer());
    await http.get('/api/health').expect(200);
    await http
      .post('/api/auth/login')
      .send({ email: 'alice@example.test', password: 'wrong-password' })
      .expect(401);
    const sessions = await http
      .get('/api/auth/sessions')
      .set(auth(alice))
      .expect(200);
    expect(bodyAs<Array<{ _id: string }>>(sessions)).toEqual([
      expect.objectContaining({ current: true }),
    ]);
    expect(bodyAs<Array<{ _id: string }>>(sessions)[0]).not.toHaveProperty(
      'refreshToken',
    );
    const refreshed = await http
      .post('/api/auth/refresh')
      .send({ refresh_token: alice.refresh_token })
      .expect(201);
    await http
      .get('/api/users/me')
      .set(
        'Authorization',
        'Bearer ' + bodyAs<{ access_token: string }>(refreshed).access_token,
      )
      .expect(200);
    await http
      .post('/api/auth/register')
      .send({
        username: 'alice',
        email: 'alice@example.test',
        password: 'test-password',
      })
      .expect(409);
  });

  it('deduplicates direct chats and delivers a saved message to a connected participant', async () => {
    const http = request(app.getHttpServer());
    const [first, second] = await Promise.all([
      http
        .post('/api/chat/conversations')
        .set(auth(alice))
        .send({ type: 'private', participants: [bob.user._id] })
        .expect(201),
      http
        .post('/api/chat/conversations')
        .set(auth(bob))
        .send({ type: 'private', participants: [alice.user._id] })
        .expect(201),
    ]);
    direct = bodyAs<{ _id: string }>(first)._id;
    expect(direct).toBe(bodyAs<{ _id: string }>(second)._id);
    const delivery = event<{ _id: string; content: string }>(
      bobSocket,
      'newMessage',
    );
    const response = await http
      .post('/api/chat/messages')
      .set(auth(alice))
      .send({
        conversationId: direct,
        type: 'text',
        content: 'Planning the review',
      })
      .expect(201);
    sent = bodyAs<{ _id: string }>(response)._id;
    await expect(delivery).resolves.toMatchObject({
      _id: sent,
      content: 'Planning the review',
    });
    await http
      .get('/api/chat/messages/' + direct)
      .set(auth(bob))
      .expect(200);
    await http
      .get('/api/chat/search')
      .query({ q: 'review' })
      .set(auth(bob))
      .expect(200)
      .expect((response) =>
        expect(bodyAs<Array<{ _id: string }>>(response)[0]._id).toBe(sent),
      );
    const receipt = event<{ userId: string }>(bobSocket, 'messageRead');
    bobSocket.emit('markAsRead', { messageId: sent });
    await expect(receipt).resolves.toMatchObject({ userId: bob.user._id });
  });

  it('checks membership for message actions and publishes edits and reactions', async () => {
    const http = request(app.getHttpServer());
    await http
      .get('/api/chat/messages/' + direct)
      .set(auth(eve))
      .expect(403);
    await http
      .post('/api/chat/messages/' + sent + '/react')
      .set(auth(eve))
      .send({ emoji: '👍' })
      .expect(403);
    await http
      .post('/api/chat/messages/' + sent + '/star')
      .set(auth(eve))
      .expect(403);
    await http
      .patch('/api/chat/messages/' + sent)
      .set(auth(bob))
      .send({ content: 'Different author' })
      .expect(403);
    const edited = event<{ _id: string; content: string }>(
      bobSocket,
      'messageEdited',
    );
    await http
      .patch('/api/chat/messages/' + sent)
      .set(auth(alice))
      .send({ content: 'Updated review' })
      .expect(200);
    await expect(edited).resolves.toMatchObject({
      _id: sent,
      content: 'Updated review',
    });
    await http
      .post('/api/chat/messages/' + sent + '/react')
      .set(auth(bob))
      .send({ emoji: '👍' })
      .expect(201)
      .expect((response) =>
        expect(bodyAs<{ reactions: unknown }>(response).reactions).toEqual([
          expect.objectContaining({ userId: bob.user._id, emoji: '👍' }),
        ]),
      );
  });

  it('shares encrypted-at-rest attachments with current participants', async () => {
    const http = request(app.getHttpServer());
    const uploaded = await http
      .post('/api/uploads')
      .set(auth(alice))
      .attach('file', Buffer.from('Review notes'), 'notes.txt')
      .expect(201);
    const { url } = bodyAs<{ url: string }>(uploaded);
    const attachment = '/api' + url;
    await http.get(attachment).set(auth(bob)).expect(404);
    await http
      .post('/api/chat/messages')
      .set(auth(alice))
      .send({ conversationId: direct, type: 'file', content: url })
      .expect(201);
    await http
      .get(attachment)
      .set(auth(bob))
      .expect(200)
      .expect((response) => {
        expect(bodyAs<Buffer>(response).toString()).toBe('Review notes');
      });
    await http.get(attachment).set(auth(eve)).expect(404);
    await http.get(attachment).expect(401);
    await http.get(url).expect(404);
  });

  it('updates membership and transfers the last group admin role when they leave', async () => {
    const http = request(app.getHttpServer());
    const group = await http
      .post('/api/chat/conversations')
      .set(auth(alice))
      .send({
        type: 'group',
        name: 'Review group',
        participants: [bob.user._id],
      })
      .expect(201);
    const groupPath =
      '/api/chat/conversations/' + bodyAs<{ _id: string }>(group)._id;
    await http
      .post(groupPath + '/members')
      .set(auth(bob))
      .send({ userId: eve.user._id })
      .expect(403);
    await http
      .post(groupPath + '/members')
      .set(auth(alice))
      .send({ userId: eve.user._id })
      .expect(201);
    await http.get(groupPath).set(auth(eve)).expect(200);
    await http
      .delete(groupPath + '/members/' + alice.user._id)
      .set(auth(alice))
      .expect(200);
    await http.get(groupPath).set(auth(alice)).expect(403);
    await http
      .patch(groupPath)
      .set(auth(bob))
      .send({ name: 'Updated review group' })
      .expect(200);
  });

  it('saves private receipts, pages history and scopes shared media', async () => {
    const http = request(app.getHttpServer());
    await http
      .patch('/api/users/me/privacy')
      .set(auth(bob))
      .send({ showReadReceipts: false })
      .expect(200);
    const newest = await http
      .post('/api/chat/messages')
      .set(auth(alice))
      .send({
        conversationId: direct,
        type: 'text',
        content: 'Private receipt test',
      })
      .expect(201);
    const messageId = bodyAs<{ _id: string }>(newest)._id;
    const unread = async (account: Account) => {
      const response = await http
        .get('/api/chat/conversations')
        .set(auth(account))
        .expect(200);
      return bodyAs<Array<{ _id: string; unreadCount: number }>>(response).find(
        (item) => item._id === direct,
      )?.unreadCount;
    };
    const beforeRead = await unread(bob);
    expect(beforeRead).toBeGreaterThan(0);
    const acknowledgement = event<{ messageId: string }>(
      bobSocket,
      'messageRead',
    );
    bobSocket.emit('markAsRead', { messageId });
    await expect(acknowledgement).resolves.toMatchObject({ messageId });
    expect(await unread(bob)).toBe(Number(beforeRead) - 1);
    const historyPath = '/api/chat/messages/' + direct;
    const mine = await http
      .get(historyPath)
      .query({ at: messageId, limit: 1 })
      .set(auth(bob))
      .expect(200);
    const theirs = await http
      .get(historyPath)
      .query({ limit: 1 })
      .set(auth(alice))
      .expect(200);
    expect(bodyAs<Array<{ readBy: string[] }>>(mine)[0].readBy).toContain(
      bob.user._id,
    );
    expect(bodyAs<Array<{ readBy: string[] }>>(theirs)[0].readBy).not.toContain(
      bob.user._id,
    );
    expect(bodyAs<unknown[]>(theirs)[0]).not.toHaveProperty('privateReadBy');
    const earlier = await http
      .get(historyPath)
      .query({ before: messageId, limit: 1 })
      .set(auth(alice))
      .expect(200);
    expect(bodyAs<Array<{ type: string }>>(earlier)[0].type).toBe('file');
    const media = '/api/chat/conversations/' + direct + '/attachments';
    await http
      .get(media)
      .set(auth(bob))
      .expect(200)
      .expect((result) =>
        expect(bodyAs<Array<{ type: string }>>(result)[0].type).toBe('file'),
      );
    await http.get(media).set(auth(eve)).expect(403);
  });

  it('keeps pinned chats, folders and muted notifications private to their owner', async () => {
    const http = request(app.getHttpServer());
    const path = '/api/chat/conversations/' + direct + '/preferences';
    await http
      .patch(path)
      .set(auth(alice))
      .send({ pinned: true, muted: true, folder: 'Review' })
      .expect(200);
    const [ours, theirs] = await Promise.all(
      [alice, bob].map((account) =>
        http.get('/api/chat/conversations').set(auth(account)).expect(200),
      ),
    );
    type Item = {
      _id: string;
      preferences: { pinned: boolean; folder: string; muted: boolean };
    };
    expect(bodyAs<Item[]>(ours)[0].preferences).toMatchObject({
      pinned: true,
      muted: true,
      folder: 'Review',
    });
    expect(
      bodyAs<Item[]>(theirs).find((item) => item._id === direct)?.preferences,
    ).toMatchObject({ pinned: false, muted: false, folder: '' });
    await http.patch(path).set(auth(eve)).send({ archived: true }).expect(403);
  });

  it('publishes group polls and admin announcements with membership checks', async () => {
    const http = request(app.getHttpServer());
    const group = await http
      .post('/api/chat/conversations')
      .set(auth(alice))
      .send({
        type: 'group',
        name: 'Planning team',
        participants: [bob.user._id],
      })
      .expect(201);
    const groupId = bodyAs<{ _id: string }>(group)._id;
    const path = '/api/chat/conversations/' + groupId;
    const poll = await http
      .post(path + '/polls')
      .set(auth(alice))
      .send({ question: 'Pick a date', options: ['Monday', 'Tuesday'] })
      .expect(201);
    const { _id: pollId } = bodyAs<{ _id: string }>(poll);
    const votePath = '/api/chat/messages/' + pollId + '/poll-vote';
    await http
      .put(votePath)
      .set(auth(eve))
      .send({ options: [1] })
      .expect(403);
    await http
      .put(votePath)
      .set(auth(bob))
      .send({ options: [0, 1] })
      .expect(400);
    const voted = event<{ _id: string }>(bobSocket, 'pollUpdated');
    const result = await http
      .put(votePath)
      .set(auth(bob))
      .send({ options: [1] })
      .expect(200);
    expect(
      bodyAs<{ poll: { options: Array<{ votes: string[] }> } }>(result).poll
        .options[1].votes,
    ).toEqual([bob.user._id]);
    await expect(voted).resolves.toMatchObject({ _id: pollId });
    await http
      .post(path + '/announcements')
      .set(auth(bob))
      .send({ content: 'Team notice' })
      .expect(403);
    const announcement = await http
      .post(path + '/announcements')
      .set(auth(alice))
      .send({ content: 'Team notice' })
      .expect(201);
    expect(bodyAs<{ announcement: boolean }>(announcement).announcement).toBe(
      true,
    );
  });

  it('records call outcomes and limits the history to call participants', async () => {
    const aliceSocket = io(await app.getUrl(), {
      auth: { token: alice.access_token },
      autoConnect: false,
    });
    sockets.push(aliceSocket);
    const ready = event(aliceSocket, 'connect');
    aliceSocket.connect();
    await ready;
    const callId = randomUUID();
    const incoming = event<{ callId: string }>(bobSocket, 'incomingCall');
    await aliceSocket.timeout(3000).emitWithAck('callUser', {
      callId,
      userToCall: bob.user._id,
      type: 'voice',
      signalData: { type: 'offer', sdp: 'test offer' },
    });
    await expect(incoming).resolves.toMatchObject({ callId });
    const ringing = event<{ callId: string }>(aliceSocket, 'callRinging');
    bobSocket.emit('callRinging', { callId });
    await expect(ringing).resolves.toMatchObject({ callId });
    const accepted = event<{ callId: string }>(aliceSocket, 'callAccepted');
    bobSocket.emit('answerCall', {
      callId,
      signal: { type: 'answer', sdp: 'test answer' },
    });
    await expect(accepted).resolves.toMatchObject({ callId });
    await bobSocket.timeout(3000).emitWithAck('callConnected', { callId });
    const ended = event<{ status: string }>(bobSocket, 'callEnded');
    const activity = event<{ _id: string; duration?: number }>(
      bobSocket,
      'callActivity',
    );
    aliceSocket.emit('endCall', { callId });
    await expect(ended).resolves.toMatchObject({ status: 'completed' });
    await expect(activity).resolves.toMatchObject({
      kind: 'call',
      conversationId: direct,
      status: 'completed',
    });
    const { _id: entryId, duration } = await activity;
    expect(duration).toBeGreaterThanOrEqual(0);
    const http = request(app.getHttpServer());
    const historyPath = '/api/chat/messages/' + direct;
    await http
      .get(historyPath)
      .query({ includeCalls: true, limit: 1 })
      .set(auth(alice))
      .expect(200)
      .expect((result) =>
        expect(bodyAs<unknown[]>(result)).toEqual([
          expect.objectContaining({
            _id: entryId,
            kind: 'call',
            status: 'completed',
          }),
        ]),
      );
    await http
      .get(historyPath)
      .query({ includeCalls: true, before: entryId, limit: 1 })
      .set(auth(bob))
      .expect(200)
      .expect((result) =>
        expect(bodyAs<unknown[]>(result)[0]).not.toHaveProperty('kind'),
      );
    await http
      .get(historyPath)
      .query({ limit: 1 })
      .set(auth(bob))
      .expect(200)
      .expect((result) =>
        expect(bodyAs<unknown[]>(result)[0]).not.toHaveProperty('kind'),
      );
    await http
      .get(historyPath)
      .query({ includeCalls: true })
      .set(auth(eve))
      .expect(403);
    await http
      .get('/api/chat/calls')
      .set(auth(bob))
      .expect(200)
      .expect((result) =>
        expect(bodyAs<unknown[]>(result)[0]).toMatchObject({
          signalId: callId,
          status: 'completed',
        }),
      );
    await http.get('/api/chat/calls').set(auth(eve)).expect(200).expect([]);
  });

  it('limits group signaling to joined members and saves the call after everyone leaves', async () => {
    const http = request(app.getHttpServer());
    const group = await http
      .post('/api/chat/conversations')
      .set(auth(alice))
      .send({
        type: 'group',
        name: 'Group call test',
        participants: [bob.user._id],
      })
      .expect(201);
    const conversationId = bodyAs<{ _id: string }>(group)._id;
    const statusPath =
      '/api/chat/conversations/' + conversationId + '/group-call';
    const connect = async (account: Account) => {
      const socket = io(await app.getUrl(), {
        auth: { token: account.access_token },
        autoConnect: false,
      });
      sockets.push(socket);
      const ready = event(socket, 'connect');
      socket.connect();
      await ready;
      return socket;
    };
    const [host, outsider] = await Promise.all([connect(alice), connect(eve)]);
    const args = { conversationId, type: 'video', requestId: randomUUID() };
    await expect(
      outsider.timeout(3000).emitWithAck('groupCallJoin', args),
    ).resolves.toHaveProperty('error');
    await http.get(statusPath).set(auth(eve)).expect(403);
    const invited = event<{ room: { id: string } }>(
      bobSocket,
      'groupCallChanged',
    );
    const started = (await host
      .timeout(3000)
      .emitWithAck('groupCallJoin', args)) as {
      room: { id: string };
      peerId: string;
    };
    await expect(invited).resolves.toMatchObject({
      room: { id: started.room.id },
    });
    const callId = started.room.id;
    await http
      .get(statusPath)
      .set(auth(bob))
      .expect(200)
      .expect((response) =>
        expect(bodyAs<{ id: string }>(response).id).toBe(callId),
      );
    const guest = (await bobSocket.timeout(3000).emitWithAck('groupCallJoin', {
      ...args,
      callId,
      requestId: randomUUID(),
    })) as { peerId: string };
    const signal = event<{ from: string; description: { sdp: string } }>(
      bobSocket,
      'groupCallSignal',
    );
    outsider.emit('groupCallSignal', {
      callId,
      to: guest.peerId,
      description: { type: 'offer', sdp: 'outside room' },
    });
    host.emit('groupCallSignal', {
      callId,
      to: guest.peerId,
      description: { type: 'offer', sdp: 'from joined member' },
    });
    await expect(signal).resolves.toMatchObject({
      from: started.peerId,
      description: { sdp: 'from joined member' },
    });
    await host
      .timeout(3000)
      .emitWithAck('groupCallConnected', { callId, to: guest.peerId });
    await host.timeout(3000).emitWithAck('groupCallLeave', { callId });
    await http
      .get(statusPath)
      .set(auth(bob))
      .expect(200)
      .expect((response) =>
        expect(bodyAs<{ members: unknown[] }>(response).members).toHaveLength(
          1,
        ),
      );
    const finished = event<{ group: boolean; status: string }>(
      host,
      'callActivity',
    );
    await bobSocket.timeout(3000).emitWithAck('groupCallLeave', { callId });
    await expect(finished).resolves.toMatchObject({
      group: true,
      status: 'completed',
    });
    await http
      .get('/api/chat/messages/' + conversationId)
      .query({ includeCalls: true })
      .set(auth(bob))
      .expect(200)
      .expect((response) =>
        expect(bodyAs<unknown[]>(response)[0]).toMatchObject({
          kind: 'call',
          group: true,
          status: 'completed',
        }),
      );
  });

  it('revokes a second session without signing out the current device', async () => {
    const http = request(app.getHttpServer());
    const second = await http
      .post('/api/auth/login')
      .send({
        email: 'alice@example.test',
        password: 'test-password',
      })
      .expect(201);
    const sessions = await http
      .get('/api/auth/sessions')
      .set(auth(alice))
      .expect(200);
    const other = bodyAs<Array<{ _id: string; current: boolean }>>(
      sessions,
    ).find((session) => !session.current);
    expect(other).toBeDefined();
    await http
      .delete('/api/auth/sessions/' + other?._id)
      .set(auth(eve))
      .expect(404);
    await http
      .delete('/api/auth/sessions/' + other?._id)
      .set(auth(alice))
      .expect(200);
    await http
      .get('/api/users/me')
      .set(auth(bodyAs<Account>(second)))
      .expect(401);
    await http.get('/api/users/me').set(auth(alice)).expect(200);
  });

  it('installs group keys per member and rotates them when membership changes', async () => {
    const http = request(app.getHttpServer());
    await Promise.all(
      [alice, bob, eve].map((account) => {
        const key = createECDH('prime256v1');
        key.generateKeys();
        return http
          .put('/api/encryption/keys/me')
          .set(auth(account))
          .send({ publicKey: key.getPublicKey('base64') })
          .expect(200);
      }),
    );
    const group = await http
      .post('/api/chat/conversations')
      .set(auth(alice))
      .send({
        type: 'group',
        name: 'Encrypted group',
        participants: [bob.user._id, eve.user._id],
      })
      .expect(201);
    const groupId = bodyAs<{ _id: string }>(group)._id;
    const path = '/api/chat/conversations/' + groupId + '/encryption';
    await http.get(path).set(auth(bob)).expect(403);
    const encode = (length: number) =>
      Buffer.alloc(length, 1).toString('base64');
    const install = (members: Account[], revision: number) => ({
      epoch: randomUUID(),
      revision,
      envelopes: members.map((account) => ({
        userId: account.user._id,
        encryptedContent: encode(44),
        iv: encode(12),
        tag: encode(16),
      })),
    });
    const first = install([alice, bob, eve], 0);
    await http.put(path).set(auth(alice)).send(first).expect(200);
    await http
      .get(path + '/' + first.epoch)
      .set(auth(bob))
      .expect(200)
      .expect((response) =>
        expect(bodyAs<object>(response)).not.toHaveProperty('envelopes'),
      );
    await http
      .post('/api/chat/messages')
      .set(auth(bob))
      .send({
        conversationId: groupId,
        type: 'text',
        content: 'Plain text after enabling encryption',
      })
      .expect(400);
    const encrypted = {
      conversationId: groupId,
      type: 'text',
      content: 'Encrypted message',
      isEncrypted: true,
      encryptedContent: encode(16),
      encryptionIv: encode(12),
      encryptionTag: encode(16),
      encryptionAlgorithm: 'aes-gcm',
    };
    await http
      .post('/api/chat/messages')
      .set(auth(bob))
      .send({ ...encrypted, encryptionEpoch: first.epoch })
      .expect(201);
    await http
      .delete('/api/chat/conversations/' + groupId + '/members/' + eve.user._id)
      .set(auth(alice))
      .expect(200);
    await http
      .get(path + '/' + first.epoch)
      .set(auth(eve))
      .expect(404);
    await http
      .post('/api/chat/messages')
      .set(auth(bob))
      .send({ ...encrypted, encryptionEpoch: first.epoch })
      .expect(409);
    const second = install([alice, bob], 1);
    await http.put(path).set(auth(bob)).send(second).expect(200);
    await http
      .post('/api/chat/messages')
      .set(auth(alice))
      .send({ ...encrypted, encryptionEpoch: second.epoch })
      .expect(201);
  });

  it('revokes access, refresh, and connected sockets on logout', async () => {
    const disconnected = event(bobSocket, 'disconnect');
    const http = request(app.getHttpServer());
    await http.post('/api/auth/logout').set(auth(bob)).expect(201);
    await disconnected;
    await http.get('/api/users/me').set(auth(bob)).expect(401);
    await http
      .post('/api/auth/refresh')
      .send({ refresh_token: bob.refresh_token })
      .expect(401);
  });
});
