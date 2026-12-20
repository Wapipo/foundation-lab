// HTTP layer for /api/entries: read the request, validate, call the repo, reply.
// No SQL here (layering rule).
import { Router } from 'express';
import * as repo from '../repositories/entriesRepo.js';
import { parseId, validateEntry, validateListQuery } from '../validation.js';
import { notFound } from '../errors.js';

export const entriesRouter = Router();

entriesRouter.get('/', async (req, res) => {
  const query = validateListQuery(req.query);
  const { rows, total } = await repo.listEntries(query);
  res.json({
    data: rows,
    meta: {
      total,
      page: query.page,
      limit: query.limit,
      pages: Math.max(1, Math.ceil(total / query.limit)),
    },
  });
});

entriesRouter.get('/:id', async (req, res) => {
  const entry = await repo.getEntry(parseId(req.params.id));
  if (!entry) throw notFound('Entry not found');
  res.json({ data: entry });
});

entriesRouter.post('/', async (req, res) => {
  const data = validateEntry(req.body);
  const entry = await repo.createEntry(data);
  res.status(201).location(`/api/entries/${entry.id}`).json({ data: entry });
});

entriesRouter.patch('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  const data = validateEntry(req.body, { partial: true });
  const entry = await repo.updateEntry(id, data);
  if (!entry) throw notFound('Entry not found');
  res.json({ data: entry });
});

entriesRouter.delete('/:id', async (req, res) => {
  const deleted = await repo.deleteEntry(parseId(req.params.id));
  if (!deleted) throw notFound('Entry not found');
  res.status(204).end();
});
