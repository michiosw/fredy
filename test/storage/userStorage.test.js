/*
 * Copyright (c) 2026 by Christian Kellner.
 * Licensed under Apache-2.0 with Commons Clause and Attribution/Naming Clause
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as hasher from '../../lib/services/security/hash.js';

describe('userStorage', () => {
  let queries;
  let executions;
  let userStorage;

  beforeEach(async () => {
    queries = [];
    executions = [];

    vi.resetModules();
    vi.doMock('nanoid', () => ({ nanoid: () => 'generated-user-id' }));
    vi.doMock('../../lib/services/storage/SqliteConnection.js', () => ({
      default: {
        query: (sql) => {
          queries.push(sql);
          if (sql.includes('SELECT id FROM users LIMIT 1')) return [];
          if (sql.includes('COUNT(1)')) return [{ c: 0 }];
          return [];
        },
        execute: (sql, params) => {
          executions.push({ sql, params });
        },
      },
    }));

    userStorage = await import('../../lib/services/storage/userStorage.js');
  });

  afterEach(() => {
    delete process.env.FREDY_BOOTSTRAP_ADMIN_USERNAME;
    delete process.env.FREDY_BOOTSTRAP_ADMIN_PASSWORD;
    vi.restoreAllMocks();
  });

  it('refuses to create a default admin without a configured password', () => {
    expect(() => userStorage.ensureAdminUserExists()).toThrow(
      'FREDY_BOOTSTRAP_ADMIN_PASSWORD must be set to a non-default password with at least 12 characters.',
    );
    expect(executions).toHaveLength(0);
  });

  it('creates the first admin from bootstrap environment variables', () => {
    process.env.FREDY_BOOTSTRAP_ADMIN_USERNAME = 'michel';
    process.env.FREDY_BOOTSTRAP_ADMIN_PASSWORD = 'correct-horse-battery';

    userStorage.ensureAdminUserExists();

    expect(queries).toContain('SELECT id FROM users LIMIT 1');
    expect(executions).toHaveLength(1);
    expect(executions[0].params).toMatchObject({
      id: 'generated-user-id',
      username: 'michel',
      password: hasher.hash('correct-horse-battery'),
    });
    expect(executions[0].params.password).not.toBe(hasher.hash('admin'));
  });
});
