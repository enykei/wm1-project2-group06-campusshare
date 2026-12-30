import { Router } from 'express';
import {
  get, id, forbidden, required, fields, string,
  ref, paginate, query, pageRules, invalid,
} from './domain.js';

export function messagingRoutes({ store, clock, identity }) {
  const router = Router();

  const handle = (method, path, operation, write = false) => router[method](path, async (req, res, next) => {
    try {
      const run = (db) => operation(req, db, clock());
      const result = write ? await store.change(run) : await run(store.read());
      res.status(method === 'post' ? 201 : 200).json(result?.pagination ? result : { data: result });
    } catch (error) {
      next(error);
    }
  });

  const participant = (req, db, conv) => {
    const user = identity(req, db);
    if (!conv.participantIds.includes(user.id)) forbidden();
    return user;
  };

  const messagesOf = (db, conversationId) => db.messages
    .filter((m) => m.conversationId === conversationId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  const convView = (db, conv, userId) => {
    const msgs = messagesOf(db, conv.id);
    const last = msgs.at(-1) ?? null;
    return {
      ...conv,
      lastMessage: last
        ? { id: last.id, senderId: last.senderId, body: last.body, createdAt: last.createdAt }
        : null,
      unreadCount: msgs.filter((m) => m.senderId !== userId && !(m.readBy ?? []).includes(userId)).length,
    };
  };

  handle('get', '/conversations', (req, db) => {
    const user = identity(req, db);
    const q = query(req.query, { ...pageRules, listingId: string, transactionId: string });
    const rows = db.conversations
      .filter((c) => c.participantIds.includes(user.id))
      .filter((c) => (!q.listingId || c.listingId === q.listingId) &&
        (!q.transactionId || c.transactionId === q.transactionId))
      .map((c) => convView(db, c, user.id));
    return paginate(rows, q, 'updatedAt');
  });

  handle('post', '/conversations', (req, db, now) => {
    const user = identity(req, db);
    const body = fields(req.body, ['participantId', 'listingId', 'transactionId']);

    required(string(body.participantId, 1, 200), 'participantId');
    const other = ref(db.users, body.participantId, 'participantId');
    if (other.id === user.id) invalid('participantId', 'Cannot start a conversation with yourself.');
    const pair = [user.id, other.id];

    if (body.listingId) {
      const listing = ref(db.listings, body.listingId, 'listingId');
      if (!pair.includes(listing.providerId)) forbidden();
    }
    if (body.transactionId) {
      const transaction = ref(db.transactions, body.transactionId, 'transactionId');
      if (!pair.includes(transaction.providerId) || !pair.includes(transaction.consumerId)) forbidden();
      if (body.listingId && transaction.listingId !== body.listingId) {
        invalid('listingId', 'Listing does not match the transaction.');
      }
    }

    const existing = db.conversations.find((c) =>
      pair.every((userId) => c.participantIds.includes(userId)) &&
      c.listingId === (body.listingId ?? null) &&
      c.transactionId === (body.transactionId ?? null));
    if (existing) return convView(db, existing, user.id);

    const at = now.toISOString();
    const conv = {
      id: id('conv'),
      participantIds: pair,
      listingId: body.listingId ?? null,
      transactionId: body.transactionId ?? null,
      createdAt: at,
      updatedAt: at,
    };
    db.conversations.push(conv);
    return convView(db, conv, user.id);
  }, true);

  handle('get', '/conversations/:id/messages', (req, db) => {
    const conv = get(db.conversations, req.params.id);
    participant(req, db, conv);
    const q = query(req.query, pageRules);
    const result = paginate(messagesOf(db, conv.id), q, 'createdAt');
    if ((q.order ?? 'desc') === 'desc') result.data.reverse();
    return result;
  });

  handle('post', '/conversations/:id/messages', (req, db, now) => {
    const conv = get(db.conversations, req.params.id);
    const user = participant(req, db, conv);
    const body = fields(req.body, ['body']);
    required(string(body.body, 1, 2000), 'body');

    const at = now.toISOString();
    const msg = {
      id: id('msg'),
      conversationId: conv.id,
      senderId: user.id,
      body: body.body.trim(),
      readBy: [user.id],
      createdAt: at,
    };
    db.messages.push(msg);
    conv.updatedAt = at;
    return msg;
  }, true);

  handle('patch', '/conversations/:id/read', (req, db) => {
    const conv = get(db.conversations, req.params.id);
    const user = participant(req, db, conv);
    let marked = 0;
    for (const m of messagesOf(db, conv.id)) {
      if (!(m.readBy ?? []).includes(user.id)) {
        m.readBy = [...(m.readBy ?? []), user.id];
        marked += 1;
      }
    }
    return { conversationId: conv.id, marked };
  }, true);

  return router;
}