import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from 'node:crypto';
import { EntityManager } from 'typeorm';
import { z } from 'zod';

const session = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1),
  expires_in: z.number().positive(),
  api_server: z
    .string()
    .regex(/^https:\/\/api\d+\.iq\.questrade\.com\/(?:v1\/?)?$/i),
});
type Session = z.infer<typeof session> & { expires: number };
const symbols = z.object({
  symbols: z.array(
    z.object({
      symbol: z.string(),
      symbolId: z.number().int(),
      currency: z.string(),
    }),
  ),
});
const prices = z.object({
  quotes: z.array(
    z.object({
      symbolId: z.number(),
      lastTradePrice: z.number().nullish(),
      lastTradeTime: z.string().nullish(),
      delay: z.union([z.boolean(), z.number()]).nullish(),
    }),
  ),
});
type Security = { symbol: string; currency: string; symbolId?: number };
const listing = z.object({
  symbol: z.string().regex(/^[A-Z0-9][A-Z0-9.-]{0,23}$/),
  symbolId: z.number().int().positive().max(2147483647),
  description: z.string(),
  listingExchange: z.string(),
  currency: z.enum(['CAD', 'USD']),
  securityType: z.string().regex(/^(Stock|ETF|ExchangeTradedFund)$/i),
});
type Quote = Security & {
  price: number;
  delayed: boolean | null;
  tradeTime: string | null;
};

function seal(data: Session, key: Buffer, user: number) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(String(user)));
  const bytes = Buffer.concat([
    cipher.update(JSON.stringify(data)),
    cipher.final(),
  ]);
  return Buffer.concat([iv, cipher.getAuthTag(), bytes]).toString('base64');
}
function open(text: string, key: Buffer, user: number): Session {
  const bytes = Buffer.from(text, 'base64');
  const cipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(0, 12));
  cipher.setAAD(Buffer.from(String(user)));
  cipher.setAuthTag(bytes.subarray(12, 28));
  return JSON.parse(
    Buffer.concat([
      cipher.update(bytes.subarray(28)),
      cipher.final(),
    ]).toString(),
  );
}

@Injectable()
export class Questrade {
  constructor(private readonly db: EntityManager) {}
  enabled(user: number) {
    return (
      String(user) === process.env.QUESTRADE_USER_ID &&
      !!process.env.QUESTRADE_REFRESH_TOKEN &&
      Buffer.from(process.env.QUESTRADE_KEY || '', 'base64').length === 32
    );
  }
  private async credentials(user: number, expired?: string) {
    const token = process.env.QUESTRADE_REFRESH_TOKEN!;
    const key = Buffer.from(process.env.QUESTRADE_KEY!, 'base64');
    const seed = createHash('sha256').update(token).digest('hex');
    // A rotated refresh token must be committed before attempting market calls.
    return this.db.transaction(async (tx) => {
      await tx.query('SELECT pg_advisory_xact_lock(8241,$1)', [user]);
      const [row] = await tx.query(
        'SELECT encrypted FROM expense_tracker.quote_session WHERE "userId"=$1 AND seed=$2',
        [user, seed],
      );
      const old = row ? open(row.encrypted, key, user) : null;
      if (
        old &&
        old.expires > Date.now() + 60000 &&
        old.access_token !== expired
      )
        return old;
      const response = await fetch('https://login.questrade.com/oauth2/token', {
        method: 'POST',
        body: new URLSearchParams({
          grant_type: 'refresh_token',
          refresh_token: old?.refresh_token ?? token,
        }),
        redirect: 'error',
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) throw new Error('authorization');
      const auth = session.parse(await response.json());
      const next = { ...auth, expires: Date.now() + auth.expires_in * 1000 };
      await tx.query(
        `INSERT INTO expense_tracker.quote_session ("userId",seed,encrypted) VALUES ($1,$2,$3)
 ON CONFLICT ("userId") DO UPDATE SET seed=excluded.seed,encrypted=excluded.encrypted`,
        [user, seed, seal(next, key, user)],
      );
      return next;
    });
  }
  private async market<T>(
    user: number,
    run: (get: (path: string) => Promise<any>) => Promise<T>,
  ): Promise<T> {
    if (!this.enabled(user))
      throw new ServiceUnavailableException(
        'Questrade is not configured for this portfolio.',
      );

    try {
      let auth = await this.credentials(user);
      const get = async (path: string) => {
        const request = () =>
          fetch(auth.api_server.replace(/\/(v1\/?)?$/, '') + '/v1/' + path, {
            headers: { Authorization: 'Bearer ' + auth.access_token },
            redirect: 'error',
            signal: AbortSignal.timeout(8000),
          });
        let res = await request();
        if (res.status === 401) {
          auth = await this.credentials(user, auth.access_token);
          res = await request();
        }
        if (!res.ok) throw new Error('market data');
        return res.json();
      };
      return await run(get);
    } catch {
      throw new ServiceUnavailableException(
        'Questrade market data is unavailable. Try again later.',
      );
    }
  }

  async search(user: number, prefix: string) {
    return this.market(user, async (get) => {
      const data = await get(
        'symbols/search?prefix=' + encodeURIComponent(prefix),
      );
      const results = z.array(z.unknown()).parse(data.symbols ?? data.symbol);
      const matches = results
        .flatMap((item) => {
          const parsed = listing.safeParse(item);
          if (!parsed.success) return [];
          const { securityType, listingExchange, ...s } = parsed.data;
          const kind =
            /ETF|ExchangeTradedFund/i.test(securityType) ||
            /\bETF\b|exchange.traded fund/i.test(s.description)
              ? 'ETF'
              : 'Stock';
          return [{ ...s, exchange: listingExchange, kind }];
        })
        .filter(
          (s, i, all) =>
            all.findIndex(
              (x) => x.symbol === s.symbol && x.currency === s.currency,
            ) === i,
        )
        .sort(
          (a, b) =>
            Number(b.symbol === prefix.toUpperCase()) -
            Number(a.symbol === prefix.toUpperCase()),
        )
        .slice(0, 10);
      if (matches.length)
        await this.db.query(
          `INSERT INTO expense_tracker.market_symbol AS m(symbol,currency,"symbolId",description,exchange)
        SELECT symbol,currency,"symbolId",description,exchange FROM jsonb_to_recordset($1::jsonb)
        AS r(symbol text,currency text,"symbolId" integer,description text,exchange text)
        ON CONFLICT (symbol,currency) DO UPDATE SET "symbolId"=excluded."symbolId", description=excluded.description, exchange=excluded.exchange, updated=now()
        WHERE m.updated < now()-interval '1 day' OR m."symbolId"<>excluded."symbolId"`,
          [JSON.stringify(matches)],
        );
      return matches;
    });
  }

  async quotes(user: number, holdings: Security[]): Promise<Quote[]> {
    return this.market(user, async (get) => {
      const result: Quote[] = [];
      for (let i = 0; i < holdings.length; i += 40) {
        const batch = holdings.slice(i, i + 40);
        const names = batch.filter((h) => !h.symbolId).map((h) => h.symbol);
        const resolved = names.length
          ? symbols
              .parse(
                await get(
                  'symbols?names=' + names.map(encodeURIComponent).join(','),
                ),
              )
              .symbols.filter(
                (s) =>
                  names.includes(s.symbol) &&
                  batch.some(
                    (h) => h.symbol === s.symbol && h.currency === s.currency,
                  ),
              )
          : [];
        const matches = [...batch.filter((h) => h.symbolId), ...resolved];
        if (!matches.length) continue;
        const rows = prices.parse(
          await get(
            'markets/quotes?ids=' + matches.map((s) => s.symbolId).join(','),
          ),
        ).quotes;
        for (const s of matches) {
          const q = rows.find((r) => r.symbolId === s.symbolId);
          if (q?.lastTradePrice == null || q.lastTradePrice < 0) continue;
          result.push({
            symbol: s.symbol,
            currency: s.currency,
            price: q.lastTradePrice,
            delayed: q.delay == null ? null : Boolean(q.delay),
            tradeTime:
              q.lastTradeTime && Number.isFinite(Date.parse(q.lastTradeTime))
                ? q.lastTradeTime
                : null,
          });
        }
      }
      return result;
    });
  }
}
