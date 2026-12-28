import { Router } from 'express';
import {
  get, id, forbidden, conflict, required, fields, optionalText, string,
  integer, dateMs, todayAt, fail, ref, paginate, oneOf, query, pageRules,
  invalid,
} from './domain.js';

const WANTED_STATUSES = ['open', 'fulfilled', 'closed'];

export function wantedRoutes({ store, scenario, clock, timezone, identity }) {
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

  const viewRequest = (db, row) => ({
    ...row,
    responses: db.wantedResponses.filter((r) => r.requestId === row.id),
  });

  // GET /api/wanted
  handle('get', '/wanted', (req, db) => {
    const q = query(req.query, {
      ...pageRules,
      status: oneOf(...WANTED_STATUSES),
      categoryId: string,
      authorId: string,
      startDate: (v) => Number.isFinite(dateMs(v)),
      endDate: (v) => Number.isFinite(dateMs(v)),
      sort: oneOf('createdAt', 'startDate', 'title'),
    });
    if (q.authorId) ref(db.users, q.authorId, 'authorId');
    if (q.categoryId) ref(db.categories, q.categoryId, 'categoryId');
    if (q.startDate && q.endDate && q.startDate > q.endDate) {
      fail(400, 'BAD_REQUEST', 'Invalid date range.');
    }

    const rows = db.wantedRequests
      .filter((row) =>
        (!q.status || row.status === q.status) &&
        (!q.authorId || row.authorId === q.authorId) &&
        (!q.categoryId || row.categoryId === q.categoryId) &&
        (!q.startDate || row.endDate >= q.startDate) &&
        (!q.endDate || row.startDate <= q.endDate)
      )
      .map((row) => viewRequest(db, row));

    return paginate(rows, q, 'createdAt');
  });

  // GET /api/wanted/:id
  handle('get', '/wanted/:id', (req, db) => {
    const row = get(db.wantedRequests, req.params.id);
    return viewRequest(db, row);
  });

  // POST /api/wanted
  handle('post', '/wanted', (req, db, now) => {
    const user = identity(req, db);
    if (!user.roles.includes('consumer')) forbidden();

    const body = fields(req.body, [
      'title', 'description', 'startDate', 'endDate', 'categoryId', 'maxBudget',
    ]);

    required(string(body.title, 1, 200), 'title');
    required(string(body.description, 1, 2000), 'description');
    required(Number.isFinite(dateMs(body.startDate)), 'startDate');
    required(Number.isFinite(dateMs(body.endDate)), 'endDate');

    const today = todayAt(now, timezone);
    if (body.startDate < today) invalid('startDate', 'Start date cannot be in the past.');
    if (body.endDate < body.startDate) invalid('endDate', 'End date must be on or after start date.');

    if (body.categoryId) ref(db.categories, body.categoryId, 'categoryId');
    if (body.maxBudget !== undefined && body.maxBudget !== null) {
      required(integer(body.maxBudget, 0), 'maxBudget');
    }

    const at = now.toISOString();
    const row = {
      id: id('want'),
      authorId: user.id,
      title: body.title.trim(),
      description: body.description.trim(),
      startDate: body.startDate,
      endDate: body.endDate,
      categoryId: body.categoryId ?? null,
      maxBudget: body.maxBudget ?? null,
      status: 'open',
      acceptedResponseId: null,
      createdAt: at,
      updatedAt: at,
    };

    db.wantedRequests.push(row);
    return viewRequest(db, row);
  }, true);

  // PATCH /api/wanted/:id
  handle('patch', '/wanted/:id', (req, db, now) => {
    const user = identity(req, db);
    const row = get(db.wantedRequests, req.params.id);
    if (row.authorId !== user.id) forbidden();
    if (row.status !== 'open') conflict('REQUEST_NOT_OPEN', 'Only open requests can be edited or closed.');

    const body = fields(req.body, [
      'title', 'description', 'startDate', 'endDate', 'categoryId', 'maxBudget', 'status',
    ]);

    if (body.status !== undefined) {
      required(oneOf('closed')(body.status), 'status');
      row.status = 'closed';
    }
    if (body.title !== undefined) {
      required(string(body.title, 1, 200), 'title');
      row.title = body.title.trim();
    }
    if (body.description !== undefined) {
      required(string(body.description, 1, 2000), 'description');
      row.description = body.description.trim();
    }
    if (body.startDate !== undefined) {
      required(Number.isFinite(dateMs(body.startDate)), 'startDate');
      row.startDate = body.startDate;
    }
    if (body.endDate !== undefined) {
      required(Number.isFinite(dateMs(body.endDate)), 'endDate');
      row.endDate = body.endDate;
    }
    if (row.endDate < row.startDate) invalid('endDate', 'End date must be on or after start date.');

    if (body.categoryId !== undefined) {
      if (body.categoryId) ref(db.categories, body.categoryId, 'categoryId');
      row.categoryId = body.categoryId || null;
    }
    if (body.maxBudget !== undefined) {
      if (body.maxBudget !== null) required(integer(body.maxBudget, 0), 'maxBudget');
      row.maxBudget = body.maxBudget;
    }

    row.updatedAt = now.toISOString();
    return viewRequest(db, row);
  }, true);

  // POST /api/wanted/:id/responses
  handle('post', '/wanted/:id/responses', (req, db, now) => {
    const user = identity(req, db);
    if (!user.roles.includes('provider')) forbidden();

    const request = get(db.wantedRequests, req.params.id);
    if (request.status !== 'open') conflict('REQUEST_NOT_OPEN', 'This request is no longer open.');
    if (request.authorId === user.id) forbidden();

    const body = fields(req.body, ['listingId', 'message']);
    const listing = ref(db.listings, body.listingId, 'listingId');
    if (listing.providerId !== user.id) forbidden();
    if (listing.status !== 'active') invalid('listingId', 'Listing must be active.');
    optionalText(body.message, 'message');

    const at = now.toISOString();
    const responseRow = {
      id: id('wresp'),
      requestId: request.id,
      listingId: listing.id,
      providerId: user.id,
      message: body.message ?? null,
      createdAt: at,
    };
    db.wantedResponses.push(responseRow);
    return responseRow;
  }, true);

  // POST /api/wanted/:id/responses/:responseId/accept
  handle('post', '/wanted/:id/responses/:responseId/accept', (req, db, now) => {
    const user = identity(req, db);
    const request = get(db.wantedRequests, req.params.id);
    if (request.authorId !== user.id) forbidden();
    if (request.status !== 'open') conflict('REQUEST_NOT_OPEN', 'Only open requests can accept an offer.');

    const responseRow = get(db.wantedResponses, req.params.responseId);
    if (responseRow.requestId !== request.id) invalid('responseId', 'Response does not belong to this request.');

    request.status = 'fulfilled';
    request.acceptedResponseId = responseRow.id;
    request.updatedAt = now.toISOString();
    return viewRequest(db, request);
  }, true);

  return router;
}