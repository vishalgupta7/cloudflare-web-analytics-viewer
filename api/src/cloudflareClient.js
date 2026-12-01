const GRAPHQL_ENDPOINT = 'https://api.cloudflare.com/client/v4/graphql';
const DATASET = 'rumPageloadEventsAdaptiveGroups';
const MAX_LIMIT = 5000;

// Confirmed-safe dimensions (verified against a production RUM collector).
const CORE_DIMENSIONS = ['datetimeMinute', 'requestHost', 'requestPath', 'countryName', 'deviceType', 'refererHost', 'bot'];
// Confirmed to exist via live GraphQL schema introspection against Cloudflare's
// API (AccountRumPageloadEventsAdaptiveGroupsDimensions type), but attempted
// as a group and dropped automatically if Cloudflare ever rejects one of them
// for a given account/plan, so a schema difference never breaks the sync.
const OPTIONAL_DIMENSIONS = [
  'userAgentBrowser',
  'userAgentOS',
  'browserEngine',
  'browserVersion',
  'osVersion',
  'navigationType',
];

function buildQuery(dimensions) {
  return `query RumPageloads($accountTag: String!, $siteTag: String!, $since: String!, $until: String!, $limit: Int!) {
    viewer {
      accounts(filter: { accountTag: $accountTag }) {
        ${DATASET}(filter: { datetime_gt: $since, datetime_leq: $until, siteTag: $siteTag }, limit: $limit, orderBy: [datetimeMinute_ASC]) {
          count
          sum { visits }
          dimensions { ${dimensions.join(' ')} }
        }
      }
    }
  }`;
}

async function postGraphQL(token, query, variables) {
  const res = await fetch(GRAPHQL_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ query, variables }),
  });
  const json = await res.json();
  if (!res.ok || (json.errors && json.errors.length)) {
    const message = json.errors?.map((e) => e.message).join('; ') || `HTTP ${res.status}`;
    const err = new Error(`Cloudflare GraphQL error: ${message}`);
    err.graphqlErrors = json.errors;
    throw err;
  }
  return json.data;
}

function isUnknownFieldError(err) {
  const msg = (err.graphqlErrors || []).map((e) => e.message).join(' ').toLowerCase();
  return msg.includes('cannot query field') || msg.includes('unknown argument') || msg.includes('unknown field');
}

export class CloudflareAnalyticsClient {
  constructor({ token, accountId, siteTag }) {
    this.token = token;
    this.accountId = accountId;
    this.siteTag = siteTag;
    this.supportsOptionalDimensions = null; // discovered lazily
  }

  /**
   * Fetch one window of pageload groups. Cloudflare caps a single query at
   * MAX_LIMIT rows -- callers are responsible for keeping windows narrow
   * enough that a window is unlikely to be truncated (see sync.js).
   */
  async fetchWindow(sinceISO, untilISO) {
    const dims = this.supportsOptionalDimensions === false
      ? CORE_DIMENSIONS
      : [...CORE_DIMENSIONS, ...OPTIONAL_DIMENSIONS];

    const variables = {
      accountTag: this.accountId,
      siteTag: this.siteTag,
      since: sinceISO,
      until: untilISO,
      limit: MAX_LIMIT,
    };

    try {
      const data = await postGraphQL(this.token, buildQuery(dims), variables);
      if (this.supportsOptionalDimensions === null) this.supportsOptionalDimensions = true;
      return this._extractGroups(data);
    } catch (err) {
      if (this.supportsOptionalDimensions === null && isUnknownFieldError(err)) {
        // Cloudflare's live schema doesn't have the optional dimensions --
        // remember that and retry with the confirmed-safe set only.
        this.supportsOptionalDimensions = false;
        const data = await postGraphQL(this.token, buildQuery(CORE_DIMENSIONS), variables);
        return this._extractGroups(data);
      }
      throw err;
    }
  }

  _extractGroups(data) {
    const account = data?.viewer?.accounts?.[0];
    return account ? account[DATASET] || [] : [];
  }
}
