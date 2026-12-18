import type { PrismaClient } from '@/generated/prisma/client';
import { prisma } from '@/lib/prisma';
import { parseBigIntId } from '@/lib/serializer';

type AnyRecord = Record<string, unknown>;

const SYNTHETIC_USER_FIELDS = new Set(['image']);

function coerceBigInt(value: unknown): bigint | null {
  if (typeof value === 'bigint' || typeof value === 'number' || typeof value === 'string') {
    return parseBigIntId(value);
  }
  return null;
}

function coerceBigIntCondition(condition: unknown): unknown {
  if (
    condition === null ||
    condition === undefined ||
    typeof condition === 'bigint' ||
    typeof condition === 'number' ||
    typeof condition === 'string'
  ) {
    return coerceBigInt(condition) ?? condition;
  }

  if (Array.isArray(condition)) {
    return condition.map((item) => coerceBigIntCondition(item));
  }

  if (typeof condition === 'object' && !(condition instanceof Date)) {
    const obj = condition as AnyRecord;
    const mapped: AnyRecord = { ...obj };
    for (const key of ['equals', 'not', 'gt', 'gte', 'lt', 'lte']) {
      if (key in mapped) {
        mapped[key] = coerceBigIntCondition(mapped[key]);
      }
    }
    for (const key of ['in', 'notIn']) {
      if (key in mapped && Array.isArray(mapped[key])) {
        mapped[key] = mapped[key].map((item) => coerceBigIntCondition(item));
      }
    }
    return mapped;
  }

  return condition;
}

function coerceBigIntWhere(
  where: AnyRecord | undefined,
  fields: ReadonlySet<string>
): AnyRecord | undefined {
  if (!where) {
    return undefined;
  }
  const mapped: AnyRecord = {};
  for (const [key, value] of Object.entries(where)) {
    if ((key === 'AND' || key === 'OR') && Array.isArray(value)) {
      mapped[key] = value.map((item) => coerceBigIntWhere(item as AnyRecord, fields));
      continue;
    }
    if (fields.has(key)) {
      mapped[key] = coerceBigIntCondition(value);
      continue;
    }
    mapped[key] = value;
  }
  return mapped;
}

/**
 * Mencabut seluruh sesi aktif milik user tertentu dari tabel `auth_sessions` MySQL.
 */
export async function revokeUserSessions(userId: bigint | number | string): Promise<number> {
  const parsed = parseBigIntId(userId);
  if (!parsed) {
    return 0;
  }

  const result = await prisma.authSession.deleteMany({
    where: { userId: parsed },
  });
  return result.count;
}

/**
 * Menghapus seluruh sesi dan token verifikasi dari MySQL (khusus untuk isolasi unit/integration tests).
 */
export async function clearAllAuthSessions(): Promise<void> {
  await Promise.all([
    prisma.authSession.deleteMany(),
    prisma.authVerification.deleteMany(),
  ]);
}

function enrichUserRow<T extends AnyRecord | null>(row: T): T {
  if (!row) {
    return row;
  }
  const username = typeof row.username === 'string' ? row.username : 'user';
  return {
    ...row,
    name: typeof row.name === 'string' && row.name.length > 0 ? row.name : username,
    email:
      typeof row.email === 'string' && row.email.length > 0
        ? row.email
        : `${username}@users.internal`,
    emailVerified: Boolean(row.emailVerified ?? false),
    image: null,
    displayUsername:
      typeof row.displayUsername === 'string' && row.displayUsername.length > 0
        ? row.displayUsername
        : username,
  } as T;
}

function stripSyntheticUserSelect(select: AnyRecord | undefined): AnyRecord | undefined {
  if (!select) {
    return undefined;
  }
  const cleaned: AnyRecord = {};
  for (const [key, value] of Object.entries(select)) {
    if (SYNTHETIC_USER_FIELDS.has(key)) {
      continue;
    }
    cleaned[key] = value;
  }
  cleaned.id = true;
  cleaned.username = true;
  return cleaned;
}

function sanitizeUserData(data: AnyRecord): AnyRecord {
  const cleaned: AnyRecord = {};
  for (const [key, value] of Object.entries(data)) {
    if (SYNTHETIC_USER_FIELDS.has(key)) {
      continue;
    }
    cleaned[key] = value;
  }
  return cleaned;
}

function extractUsernameFromSyntheticEmail(emailFilter: unknown): string | null {
  if (typeof emailFilter === 'string') {
    return emailFilter.endsWith('@users.internal')
      ? emailFilter.slice(0, -'@users.internal'.length)
      : null;
  }
  if (emailFilter && typeof emailFilter === 'object' && 'equals' in emailFilter) {
    const eqVal = (emailFilter as { equals?: unknown }).equals;
    if (typeof eqVal === 'string' && eqVal.endsWith('@users.internal')) {
      return eqVal.slice(0, -'@users.internal'.length);
    }
  }
  return null;
}

function sanitizeUserWhere(where: AnyRecord | undefined): AnyRecord | undefined {
  if (!where) {
    return undefined;
  }
  const mapped: AnyRecord = {};
  for (const [key, value] of Object.entries(where)) {
    if (key === 'AND' && Array.isArray(value)) {
      mapped.AND = value.map((item) => sanitizeUserWhere(item as AnyRecord));
      continue;
    }
    if (key === 'OR' && Array.isArray(value)) {
      mapped.OR = value.map((item) => sanitizeUserWhere(item as AnyRecord));
      continue;
    }
    if (key === 'id') {
      mapped.id = coerceBigIntCondition(value);
      continue;
    }
    if (key === 'email') {
      const extracted = extractUsernameFromSyntheticEmail(value);
      if (extracted) {
        mapped.OR = [{ email: value }, { username: extracted }];
      } else {
        mapped.email = value;
      }
      continue;
    }
    if (key === 'image') {
      continue;
    }
    mapped[key] = value;
  }
  return mapped;
}

function mapUserToCredentialAccount(row: {
  id: bigint;
  password: string;
  created_at: Date | null;
  updated_at: Date | null;
}): AnyRecord {
  return {
    id: row.id,
    userId: row.id,
    accountId: String(row.id),
    providerId: 'credential',
    accessToken: null,
    refreshToken: null,
    idToken: null,
    accessTokenExpiresAt: null,
    refreshTokenExpiresAt: null,
    scope: null,
    password: row.password,
    createdAt: row.created_at ?? new Date(),
    updatedAt: row.updated_at ?? new Date(),
  };
}

function unwrapFilterValue(filter: unknown): unknown {
  if (filter && typeof filter === 'object' && !Array.isArray(filter) && !(filter instanceof Date)) {
    const obj = filter as AnyRecord;
    if ('equals' in obj) {
      return obj.equals;
    }
  }
  return filter;
}

function extractUserIdFromAccountWhere(where: AnyRecord | undefined): bigint | null {
  if (!where) {
    return null;
  }
  if (Array.isArray(where.AND)) {
    for (const item of where.AND) {
      const found = extractUserIdFromAccountWhere(item as AnyRecord);
      if (found) {
        return found;
      }
    }
  }
  const raw = where.userId ?? where.accountId;
  return raw !== undefined ? coerceBigInt(unwrapFilterValue(raw)) : null;
}

function applySelect<T extends AnyRecord>(record: T, select: AnyRecord | undefined): AnyRecord {
  if (!select) {
    return { ...record };
  }
  const out: AnyRecord = {};
  for (const [key, enabled] of Object.entries(select)) {
    if (enabled && key in record) {
      out[key] = record[key];
    }
  }
  return out;
}

function sanitizeSessionSelect(select: AnyRecord | undefined): AnyRecord | undefined {
  if (!select) {
    return undefined;
  }
  const cleaned: AnyRecord = { ...select };
  if ('user' in cleaned && cleaned.user && typeof cleaned.user === 'object') {
    const userSelect = cleaned.user as AnyRecord;
    if ('select' in userSelect && userSelect.select && typeof userSelect.select === 'object') {
      cleaned.user = {
        ...userSelect,
        select: stripSyntheticUserSelect(userSelect.select as AnyRecord),
      };
    }
  }
  return cleaned;
}

function enrichSessionRow<T extends AnyRecord | null>(row: T): T {
  if (!row) {
    return row;
  }
  if ('user' in row && row.user && typeof row.user === 'object') {
    return {
      ...row,
      user: enrichUserRow(row.user as AnyRecord),
    } as T;
  }
  return row;
}

/**
 * Membuat bridge Prisma client untuk Better Auth `1.7.29` berbasis tabel MySQL `users`,
 * `auth_sessions`, `auth_accounts`, dan `auth_verifications` (Phase 9C stateful cutover).
 */
export function createBetterAuthPrismaClient(basePrisma: PrismaClient) {
  const userDelegate = {
    async create(args: { data: AnyRecord; select?: AnyRecord }) {
      const row = await basePrisma.user.create({
        data: sanitizeUserData(args.data) as never,
        select: stripSyntheticUserSelect(args.select) as never,
      });
      return enrichUserRow(row as unknown as AnyRecord);
    },

    async findFirst(args: { where?: AnyRecord; select?: AnyRecord }) {
      const row = await basePrisma.user.findFirst({
        where: sanitizeUserWhere(args.where) as never,
        select: stripSyntheticUserSelect(args.select) as never,
      });
      return enrichUserRow(row as unknown as AnyRecord | null);
    },

    async findMany(args: {
      where?: AnyRecord;
      take?: number;
      skip?: number;
      orderBy?: AnyRecord;
      select?: AnyRecord;
    }) {
      const rows = await basePrisma.user.findMany({
        where: sanitizeUserWhere(args.where) as never,
        take: args.take,
        skip: args.skip,
        orderBy: args.orderBy as never,
        select: stripSyntheticUserSelect(args.select) as never,
      });
      return rows.map((row) => enrichUserRow(row as unknown as AnyRecord));
    },

    async count(args: { where?: AnyRecord }) {
      return basePrisma.user.count({
        where: sanitizeUserWhere(args.where) as never,
      });
    },

    async update(args: { where: AnyRecord; data: AnyRecord }) {
      const row = await basePrisma.user.update({
        where: sanitizeUserWhere(args.where) as never,
        data: sanitizeUserData(args.data) as never,
      });
      return enrichUserRow(row as unknown as AnyRecord);
    },

    async updateMany(args: { where?: AnyRecord; data: AnyRecord }) {
      return basePrisma.user.updateMany({
        where: sanitizeUserWhere(args.where) as never,
        data: sanitizeUserData(args.data) as never,
      });
    },

    async delete(args: { where: AnyRecord }) {
      const row = await basePrisma.user.delete({
        where: sanitizeUserWhere(args.where) as never,
      });
      return enrichUserRow(row as unknown as AnyRecord);
    },

    async deleteMany(args: { where?: AnyRecord }) {
      return basePrisma.user.deleteMany({
        where: sanitizeUserWhere(args.where) as never,
      });
    },
  };

  const ACCOUNT_BIGINT_FIELDS = new Set(['id', 'userId']);
  const SESSION_BIGINT_FIELDS = new Set(['id', 'userId']);
  const VERIFICATION_BIGINT_FIELDS = new Set(['id']);

  const accountDelegate = {
    async create(args: { data: AnyRecord; select?: AnyRecord }) {
      const userId = coerceBigInt(args.data.userId ?? args.data.accountId);
      if (!userId) {
        throw new Error('Account bridge membutuhkan userId BigInt yang valid.');
      }
      const providerId = String(args.data.providerId ?? 'credential');
      const accountId = String(args.data.accountId ?? userId);
      const password = typeof args.data.password === 'string' ? args.data.password : null;

      const created = await basePrisma.authAccount.upsert({
        where: {
          providerId_accountId: {
            providerId,
            accountId,
          },
        },
        update: {
          password,
        },
        create: {
          userId,
          accountId,
          providerId,
          accessToken: typeof args.data.accessToken === 'string' ? args.data.accessToken : null,
          refreshToken: typeof args.data.refreshToken === 'string' ? args.data.refreshToken : null,
          idToken: typeof args.data.idToken === 'string' ? args.data.idToken : null,
          scope: typeof args.data.scope === 'string' ? args.data.scope : null,
          password,
        },
      });

      if (password && providerId === 'credential') {
        await basePrisma.user.update({
          where: { id: userId },
          data: { password },
        });
      }

      return applySelect(created as unknown as AnyRecord, args.select);
    },

    async findFirst(args: { where?: AnyRecord; select?: AnyRecord }) {
      const row = await basePrisma.authAccount.findFirst({
        where: coerceBigIntWhere(args.where, ACCOUNT_BIGINT_FIELDS) as never,
        select: args.select as never,
      });
      if (row) {
        return row;
      }

      const fallbackUserId = extractUserIdFromAccountWhere(args.where);
      if (!fallbackUserId) {
        return null;
      }
      const userRow = await basePrisma.user.findUnique({
        where: { id: fallbackUserId },
        select: { id: true, password: true, created_at: true, updated_at: true },
      });
      return userRow ? applySelect(mapUserToCredentialAccount(userRow), args.select) : null;
    },

    async findMany(args: { where?: AnyRecord; take?: number; skip?: number; select?: AnyRecord }) {
      const rows = await basePrisma.authAccount.findMany({
        where: coerceBigIntWhere(args.where, ACCOUNT_BIGINT_FIELDS) as never,
        take: args.take,
        skip: args.skip,
        select: args.select as never,
      });
      if (rows.length > 0) {
        return rows;
      }

      const fallbackUserId = extractUserIdFromAccountWhere(args.where);
      if (!fallbackUserId) {
        return [];
      }
      const userRow = await basePrisma.user.findUnique({
        where: { id: fallbackUserId },
        select: { id: true, password: true, created_at: true, updated_at: true },
      });
      return userRow ? [applySelect(mapUserToCredentialAccount(userRow), args.select)] : [];
    },

    async count(args: { where?: AnyRecord }) {
      return basePrisma.authAccount.count({
        where: coerceBigIntWhere(args.where, ACCOUNT_BIGINT_FIELDS) as never,
      });
    },

    async update(args: { where: AnyRecord; data: AnyRecord }) {
      const updated = await basePrisma.authAccount.update({
        where: coerceBigIntWhere(args.where, ACCOUNT_BIGINT_FIELDS) as never,
        data: args.data as never,
      });
      if (typeof args.data.password === 'string' && updated.providerId === 'credential') {
        await basePrisma.user.update({
          where: { id: updated.userId },
          data: { password: args.data.password },
        });
      }
      return updated;
    },

    async updateMany(args: { where?: AnyRecord; data: AnyRecord }) {
      return basePrisma.authAccount.updateMany({
        where: coerceBigIntWhere(args.where, ACCOUNT_BIGINT_FIELDS) as never,
        data: args.data as never,
      });
    },

    async delete(args: { where: AnyRecord }) {
      return basePrisma.authAccount.delete({
        where: coerceBigIntWhere(args.where, ACCOUNT_BIGINT_FIELDS) as never,
      });
    },

    async deleteMany(args: { where?: AnyRecord }) {
      return basePrisma.authAccount.deleteMany({
        where: coerceBigIntWhere(args.where, ACCOUNT_BIGINT_FIELDS) as never,
      });
    },
  };

  const sessionDelegate = {
    async create(args: { data: AnyRecord; select?: AnyRecord }) {
      const userId = coerceBigInt(args.data.userId);
      if (!userId) {
        throw new Error('Session userId tidak valid.');
      }
      const row = await basePrisma.authSession.create({
        data: {
          userId,
          token: String(args.data.token),
          expiresAt:
            args.data.expiresAt instanceof Date
              ? args.data.expiresAt
              : new Date(String(args.data.expiresAt)),
          ipAddress: typeof args.data.ipAddress === 'string' ? args.data.ipAddress : null,
          userAgent: typeof args.data.userAgent === 'string' ? args.data.userAgent : null,
        },
        select: sanitizeSessionSelect(args.select) as never,
      });
      return enrichSessionRow(row as unknown as AnyRecord);
    },

    async findFirst(args: { where?: AnyRecord; select?: AnyRecord }) {
      const row = await basePrisma.authSession.findFirst({
        where: coerceBigIntWhere(args.where, SESSION_BIGINT_FIELDS) as never,
        select: sanitizeSessionSelect(args.select) as never,
      });
      return enrichSessionRow(row as unknown as AnyRecord | null);
    },

    async findMany(args: { where?: AnyRecord; take?: number; skip?: number; select?: AnyRecord }) {
      const rows = await basePrisma.authSession.findMany({
        where: coerceBigIntWhere(args.where, SESSION_BIGINT_FIELDS) as never,
        take: args.take,
        skip: args.skip,
        select: sanitizeSessionSelect(args.select) as never,
      });
      return rows.map((row) => enrichSessionRow(row as unknown as AnyRecord));
    },

    async count(args: { where?: AnyRecord }) {
      return basePrisma.authSession.count({
        where: coerceBigIntWhere(args.where, SESSION_BIGINT_FIELDS) as never,
      });
    },

    async update(args: { where: AnyRecord; data: AnyRecord }) {
      const nextData: AnyRecord = { ...args.data };
      if ('userId' in nextData) {
        nextData.userId = coerceBigInt(nextData.userId) ?? nextData.userId;
      }
      const row = await basePrisma.authSession.update({
        where: coerceBigIntWhere(args.where, SESSION_BIGINT_FIELDS) as never,
        data: nextData as never,
      });
      return enrichSessionRow(row as unknown as AnyRecord);
    },

    async updateMany(args: { where?: AnyRecord; data: AnyRecord }) {
      const nextData: AnyRecord = { ...args.data };
      if ('userId' in nextData) {
        nextData.userId = coerceBigInt(nextData.userId) ?? nextData.userId;
      }
      return basePrisma.authSession.updateMany({
        where: coerceBigIntWhere(args.where, SESSION_BIGINT_FIELDS) as never,
        data: nextData as never,
      });
    },

    async delete(args: { where: AnyRecord }) {
      return basePrisma.authSession.delete({
        where: coerceBigIntWhere(args.where, SESSION_BIGINT_FIELDS) as never,
      });
    },

    async deleteMany(args: { where?: AnyRecord }) {
      return basePrisma.authSession.deleteMany({
        where: coerceBigIntWhere(args.where, SESSION_BIGINT_FIELDS) as never,
      });
    },
  };

  const verificationDelegate = {
    async create(args: { data: AnyRecord; select?: AnyRecord }) {
      return basePrisma.authVerification.create({
        data: {
          identifier: String(args.data.identifier),
          value: String(args.data.value),
          expiresAt:
            args.data.expiresAt instanceof Date
              ? args.data.expiresAt
              : new Date(String(args.data.expiresAt)),
        },
        select: args.select as never,
      });
    },

    async findFirst(args: { where?: AnyRecord; select?: AnyRecord }) {
      return basePrisma.authVerification.findFirst({
        where: coerceBigIntWhere(args.where, VERIFICATION_BIGINT_FIELDS) as never,
        select: args.select as never,
      });
    },

    async findMany(args: { where?: AnyRecord; take?: number; skip?: number; select?: AnyRecord }) {
      return basePrisma.authVerification.findMany({
        where: coerceBigIntWhere(args.where, VERIFICATION_BIGINT_FIELDS) as never,
        take: args.take,
        skip: args.skip,
        select: args.select as never,
      });
    },

    async count(args: { where?: AnyRecord }) {
      return basePrisma.authVerification.count({
        where: coerceBigIntWhere(args.where, VERIFICATION_BIGINT_FIELDS) as never,
      });
    },

    async update(args: { where: AnyRecord; data: AnyRecord }) {
      return basePrisma.authVerification.update({
        where: coerceBigIntWhere(args.where, VERIFICATION_BIGINT_FIELDS) as never,
        data: args.data as never,
      });
    },

    async updateMany(args: { where?: AnyRecord; data: AnyRecord }) {
      return basePrisma.authVerification.updateMany({
        where: coerceBigIntWhere(args.where, VERIFICATION_BIGINT_FIELDS) as never,
        data: args.data as never,
      });
    },

    async delete(args: { where: AnyRecord }) {
      return basePrisma.authVerification.delete({
        where: coerceBigIntWhere(args.where, VERIFICATION_BIGINT_FIELDS) as never,
      });
    },

    async deleteMany(args: { where?: AnyRecord }) {
      return basePrisma.authVerification.deleteMany({
        where: coerceBigIntWhere(args.where, VERIFICATION_BIGINT_FIELDS) as never,
      });
    },
  };

  return {
    user: userDelegate,
    account: accountDelegate,
    session: sessionDelegate,
    verification: verificationDelegate,
    $transaction: async <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => {
      return fn({
        user: userDelegate,
        account: accountDelegate,
        session: sessionDelegate,
        verification: verificationDelegate,
      });
    },
  };
}
