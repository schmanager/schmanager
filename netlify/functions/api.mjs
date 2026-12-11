// node_modules/@netlify/runtime-utils/dist/main.js
var getString = (input) => typeof input === "string" ? input : JSON.stringify(input);
var base64Decode = globalThis.Buffer ? (input) => Buffer.from(input, "base64").toString() : (input) => atob(input);
var base64Encode = globalThis.Buffer ? (input) => Buffer.from(getString(input)).toString("base64") : (input) => btoa(getString(input));
var getEnvironment = () => {
  const { Deno, Netlify, process: process2 } = globalThis;
  return Netlify?.env ?? Deno?.env ?? {
    delete: (key) => delete process2?.env[key],
    get: (key) => process2?.env[key],
    has: (key) => Boolean(process2?.env[key]),
    set: (key, value) => {
      if (process2?.env) {
        process2.env[key] = value;
      }
    },
    toObject: () => process2?.env ?? {}
  };
};

// node_modules/@netlify/otel/dist/main.js
var GET_TRACER = "__netlify__getTracer";
var getTracer = (name, version) => {
  return globalThis[GET_TRACER]?.(name, version);
};
function withActiveSpan(tracer, name, optionsOrFn, contextOrFn, fn) {
  const func = typeof contextOrFn === "function" ? contextOrFn : typeof optionsOrFn === "function" ? optionsOrFn : fn;
  if (!func) {
    throw new Error("function to execute with active span is missing");
  }
  if (!tracer) {
    return func();
  }
  return tracer.withActiveSpan(name, optionsOrFn, contextOrFn, func);
}

// node_modules/@netlify/blobs/dist/chunk-SQCJ2S3G.js
var getEnvironmentContext = () => {
  const context = globalThis.netlifyBlobsContext || getEnvironment().get("NETLIFY_BLOBS_CONTEXT");
  if (typeof context !== "string" || !context) {
    return {};
  }
  const data = base64Decode(context);
  try {
    return JSON.parse(data);
  } catch {
  }
  return {};
};
var MissingBlobsEnvironmentError = class extends Error {
  constructor(requiredProperties) {
    super(
      `The environment has not been configured to use Netlify Blobs. To use it manually, supply the following properties when creating a store: ${requiredProperties.join(
        ", "
      )}`
    );
    this.name = "MissingBlobsEnvironmentError";
  }
};
var BASE64_PREFIX = "b64;";
var METADATA_HEADER_INTERNAL = "x-amz-meta-user";
var METADATA_HEADER_EXTERNAL = "netlify-blobs-metadata";
var METADATA_MAX_SIZE = 2 * 1024;
var encodeMetadata = (metadata) => {
  if (!metadata) {
    return null;
  }
  const encodedObject = base64Encode(JSON.stringify(metadata));
  const payload = `b64;${encodedObject}`;
  if (METADATA_HEADER_EXTERNAL.length + payload.length > METADATA_MAX_SIZE) {
    throw new Error("Metadata object exceeds the maximum size");
  }
  return payload;
};
var decodeMetadata = (header) => {
  if (!header?.startsWith(BASE64_PREFIX)) {
    return {};
  }
  const encodedData = header.slice(BASE64_PREFIX.length);
  const decodedData = base64Decode(encodedData);
  const metadata = JSON.parse(decodedData);
  return metadata;
};
var getMetadataFromResponse = (response) => {
  if (!response.headers) {
    return {};
  }
  const value = response.headers.get(METADATA_HEADER_EXTERNAL) || response.headers.get(METADATA_HEADER_INTERNAL);
  try {
    return decodeMetadata(value);
  } catch {
    throw new Error(
      "An internal error occurred while trying to retrieve the metadata for an entry. Please try updating to the latest version of the Netlify Blobs client."
    );
  }
};
var NF_ERROR = "x-nf-error";
var NF_REQUEST_ID = "x-nf-request-id";
var DEPLOY_STORE_PREFIX = "deploy:";
var SITE_STORE_PREFIX = "site:";
var isDeniedWrite = (res, { method, storeName }) => (res.status === 401 || res.status === 403) && (method === "put" || method === "delete") && storeName !== void 0 && !storeName.startsWith(DEPLOY_STORE_PREFIX);
var blobsErrorMessage = (res, context, responseBody) => {
  let details = res.headers.get(NF_ERROR) || `${res.status} status code`;
  if (res.headers.has(NF_REQUEST_ID)) {
    details += `, ID: ${res.headers.get(NF_REQUEST_ID)}`;
  }
  if (isDeniedWrite(res, context)) {
    const storeName = context.storeName?.startsWith(SITE_STORE_PREFIX) ? context.storeName.slice(SITE_STORE_PREFIX.length) : context.storeName;
    const summary = `Netlify Blobs could not write to store '${storeName}' (${details}).`;
    if (context.edgeAccess) {
      return summary;
    }
    return `${summary} Builds and build plugins can only write to deploy-specific stores: use 'getDeployStore' instead of 'getStore', or pass a 'token' with write access to the store. If this code is not running in a build, check that the token and site ID are valid. See https://docs.netlify.com/build/data-and-storage/netlify-blobs/#deploy-specific-stores`;
  }
  let message = `Netlify Blobs has generated an internal error (${details})`;
  if (!res.headers.get(NF_ERROR) && responseBody) {
    message += `: ${responseBody}`;
  }
  return message;
};
var BlobsInternalError = class extends Error {
  constructor(res, context = {}, responseBody) {
    super(blobsErrorMessage(res, context, responseBody));
    this.name = "BlobsInternalError";
    this.status = res.status;
    this.responseBody = responseBody;
  }
};
var createBlobsInternalError = async (res, context = {}) => {
  const responseBody = await res.clone().text().catch(() => void 0);
  return new BlobsInternalError(res, context, responseBody);
};
var discardBody = async (res) => {
  await res.body?.cancel().catch(() => {
  });
};
var collectIterator = async (iterator) => {
  const result = [];
  for await (const item of iterator) {
    result.push(item);
  }
  return result;
};
function withSpan(span, name, fn) {
  if (span) return fn(span);
  return withActiveSpan(getTracer(), name, (span2) => {
    return fn(span2);
  });
}
var BlobsConsistencyError = class extends Error {
  constructor() {
    super(
      `Netlify Blobs has failed to perform a read using strong consistency because the environment has not been configured with a 'uncachedEdgeURL' property`
    );
    this.name = "BlobsConsistencyError";
  }
};
var REGION_AUTO = "auto";
var regions = {
  "us-east-1": true,
  "us-east-2": true,
  "eu-central-1": true,
  "ap-southeast-1": true,
  "ap-southeast-2": true
};
var isValidRegion = (input) => Object.keys(regions).includes(input);
var InvalidBlobsRegionError = class extends Error {
  constructor(region) {
    super(
      `${region} is not a supported Netlify Blobs region. Supported values are: ${Object.keys(regions).join(", ")}.`
    );
    this.name = "InvalidBlobsRegionError";
  }
};
var DEFAULT_RETRY_DELAY = getEnvironment().get("NODE_ENV") === "test" ? 1 : 5e3;
var MIN_RETRY_DELAY = 1e3;
var MAX_RETRY = 5;
var RATE_LIMIT_HEADER = "X-RateLimit-Reset";
var fetchAndRetry = async (fetch, url, options, attemptsLeft = MAX_RETRY, getRetryUrl) => {
  try {
    const res = await fetch(url, options);
    const isRetryable = res.status === 429 || res.status >= 500 || getRetryUrl !== void 0 && res.status === 403;
    if (attemptsLeft > 0 && isRetryable) {
      await discardBody(res);
      const delay = getDelay(res.headers.get(RATE_LIMIT_HEADER));
      await sleep(delay);
      const retryUrl = getRetryUrl ? await getRetryUrl() : url;
      return fetchAndRetry(fetch, retryUrl, options, attemptsLeft - 1, getRetryUrl);
    }
    return res;
  } catch (error) {
    if (attemptsLeft === 0) {
      throw error;
    }
    const delay = getDelay();
    await sleep(delay);
    const retryUrl = getRetryUrl ? await getRetryUrl() : url;
    return fetchAndRetry(fetch, retryUrl, options, attemptsLeft - 1, getRetryUrl);
  }
};
var getDelay = (rateLimitReset) => {
  if (!rateLimitReset) {
    return DEFAULT_RETRY_DELAY;
  }
  return Math.max(Number(rateLimitReset) * 1e3 - Date.now(), MIN_RETRY_DELAY);
};
var sleep = (ms) => new Promise((resolve) => {
  setTimeout(resolve, ms);
});
var SIGNED_URL_ACCEPT_HEADER = "application/json;type=signed-url";
var Client = class {
  /**
   * Whether requests reach Blobs through the edge rather than the API. Only
   * runtime environments are given an edge URL.
   */
  get edgeAccess() {
    return this.edgeURL !== void 0;
  }
  constructor({ apiURL, consistency, edgeURL, fetch, region, siteID, token, uncachedEdgeURL }) {
    this.apiURL = apiURL;
    this.consistency = consistency ?? "eventual";
    this.edgeURL = edgeURL;
    this.fetch = fetch ?? globalThis.fetch;
    this.region = region;
    this.siteID = siteID;
    this.token = token;
    this.uncachedEdgeURL = uncachedEdgeURL;
    if (!this.fetch) {
      throw new Error(
        "Netlify Blobs could not find a `fetch` client in the global scope. You can either update your runtime to a version that includes `fetch` (like Node.js 18.0.0 or above), or you can supply your own implementation using the `fetch` property."
      );
    }
  }
  async getFinalRequest({
    consistency: opConsistency,
    key,
    metadata,
    method,
    parameters = {},
    storeName
  }) {
    const encodedMetadata = encodeMetadata(metadata);
    const consistency = opConsistency ?? this.consistency;
    let urlPath = `/${this.siteID}`;
    if (storeName) {
      urlPath += `/${storeName}`;
    }
    if (key) {
      urlPath += `/${key}`;
    }
    if (this.edgeURL) {
      if (consistency === "strong" && !this.uncachedEdgeURL) {
        throw new BlobsConsistencyError();
      }
      const headers = {
        authorization: `Bearer ${this.token}`
      };
      if (encodedMetadata) {
        headers[METADATA_HEADER_INTERNAL] = encodedMetadata;
      }
      if (this.region) {
        urlPath = `/region:${this.region}${urlPath}`;
      }
      const url2 = new URL(urlPath, consistency === "strong" ? this.uncachedEdgeURL : this.edgeURL);
      for (const key2 in parameters) {
        url2.searchParams.set(key2, parameters[key2]);
      }
      return {
        headers,
        url: url2.toString()
      };
    }
    const apiHeaders = { authorization: `Bearer ${this.token}` };
    const url = new URL(`/api/v1/blobs${urlPath}`, this.apiURL ?? "https://api.netlify.com");
    for (const key2 in parameters) {
      url.searchParams.set(key2, parameters[key2]);
    }
    if (this.region) {
      url.searchParams.set("region", this.region);
    }
    if (storeName === void 0 || key === void 0) {
      return {
        headers: apiHeaders,
        url: url.toString()
      };
    }
    if (encodedMetadata) {
      apiHeaders[METADATA_HEADER_EXTERNAL] = encodedMetadata;
    }
    if (method === "head" || method === "delete") {
      return {
        headers: apiHeaders,
        url: url.toString()
      };
    }
    const res = await this.fetch(url.toString(), {
      headers: { ...apiHeaders, accept: SIGNED_URL_ACCEPT_HEADER },
      method
    });
    if (res.status !== 200) {
      throw await createBlobsInternalError(res, { edgeAccess: this.edgeAccess, method, storeName });
    }
    const { url: signedURL } = await res.json();
    const userHeaders = encodedMetadata ? { [METADATA_HEADER_INTERNAL]: encodedMetadata } : void 0;
    return {
      headers: userHeaders,
      url: signedURL
    };
  }
  async makeRequest({
    body,
    conditions = {},
    consistency,
    headers: extraHeaders,
    key,
    metadata,
    method,
    parameters,
    storeName
  }) {
    const { headers: baseHeaders = {}, url } = await this.getFinalRequest({
      consistency,
      key,
      metadata,
      method,
      parameters,
      storeName
    });
    const headers = {
      ...baseHeaders,
      ...extraHeaders
    };
    if (method === "put") {
      headers["cache-control"] = "max-age=0, stale-while-revalidate=60";
    }
    if ("onlyIfMatch" in conditions && conditions.onlyIfMatch) {
      headers["if-match"] = conditions.onlyIfMatch;
    } else if ("onlyIfNew" in conditions && conditions.onlyIfNew) {
      headers["if-none-match"] = "*";
    }
    const options = {
      body,
      headers,
      method
    };
    if (body instanceof ReadableStream) {
      options.duplex = "half";
    }
    const usesSignedUrl = !this.edgeURL && key !== void 0 && storeName !== void 0 && method !== "head" && method !== "delete";
    let getRetryUrl;
    if (usesSignedUrl) {
      getRetryUrl = async () => {
        const finalRequest = await this.getFinalRequest({ consistency, key, metadata, method, parameters, storeName });
        return finalRequest.url;
      };
    }
    return fetchAndRetry(this.fetch, url, options, void 0, getRetryUrl);
  }
};
var getClientOptions = (options, contextOverride) => {
  const context = contextOverride ?? getEnvironmentContext();
  const siteID = context.siteID ?? options.siteID;
  const token = context.token ?? options.token;
  if (!siteID || !token) {
    throw new MissingBlobsEnvironmentError(["siteID", "token"]);
  }
  if (options.region !== void 0 && !isValidRegion(options.region)) {
    throw new InvalidBlobsRegionError(options.region);
  }
  const clientOptions = {
    apiURL: context.apiURL ?? options.apiURL,
    consistency: options.consistency,
    edgeURL: context.edgeURL ?? options.edgeURL,
    fetch: options.fetch,
    region: options.region,
    siteID,
    token,
    uncachedEdgeURL: context.uncachedEdgeURL ?? options.uncachedEdgeURL
  };
  return clientOptions;
};

// node_modules/@netlify/blobs/dist/main.js
var LEGACY_STORE_INTERNAL_PREFIX = "netlify-internal/legacy-namespace/";
var STATUS_OK = 200;
var STATUS_PRE_CONDITION_FAILED = 412;
var STATUS_CONFLICT = 409;
var Store = class _Store {
  constructor(options) {
    this.client = options.client;
    if ("deployID" in options) {
      _Store.validateDeployID(options.deployID);
      let name = DEPLOY_STORE_PREFIX + options.deployID;
      if (options.name) {
        name += `:${options.name}`;
      }
      this.name = name;
    } else if (options.name.startsWith(LEGACY_STORE_INTERNAL_PREFIX)) {
      const storeName = options.name.slice(LEGACY_STORE_INTERNAL_PREFIX.length);
      _Store.validateStoreName(storeName);
      this.name = storeName;
    } else {
      _Store.validateStoreName(options.name);
      this.name = SITE_STORE_PREFIX + options.name;
    }
  }
  async delete(key) {
    const res = await this.client.makeRequest({ key, method: "delete", storeName: this.name });
    await discardBody(res);
    if (![200, 204, 404].includes(res.status)) {
      throw new BlobsInternalError(res, {
        edgeAccess: this.client.edgeAccess,
        method: "delete",
        storeName: this.name
      });
    }
  }
  async deleteAll() {
    let totalDeletedBlobs = 0;
    let hasMore = true;
    while (hasMore) {
      const res = await this.client.makeRequest({ method: "delete", storeName: this.name });
      if (res.status !== 200) {
        await discardBody(res);
        throw new BlobsInternalError(res, {
          edgeAccess: this.client.edgeAccess,
          method: "delete",
          storeName: this.name
        });
      }
      const data = await res.json();
      if (typeof data.blobs_deleted !== "number") {
        throw new BlobsInternalError(res);
      }
      totalDeletedBlobs += data.blobs_deleted;
      hasMore = typeof data.has_more === "boolean" && data.has_more;
    }
    return {
      deletedBlobs: totalDeletedBlobs
    };
  }
  async get(key, options) {
    return withSpan(options?.span, "blobs.get", async (span) => {
      const { consistency, type } = options ?? {};
      span?.setAttributes({
        "blobs.store": this.name,
        "blobs.key": key,
        "blobs.type": type,
        "blobs.method": "GET",
        "blobs.consistency": consistency
      });
      const res = await this.client.makeRequest({
        consistency,
        key,
        method: "get",
        storeName: this.name
      });
      span?.setAttributes({
        "blobs.response.body.size": res.headers.get("content-length") ?? void 0,
        "blobs.response.status": res.status
      });
      if (res.status === 404) {
        await discardBody(res);
        return null;
      }
      if (res.status !== 200) {
        await discardBody(res);
        throw new BlobsInternalError(res);
      }
      if (type === void 0 || type === "text") {
        return res.text();
      }
      if (type === "arrayBuffer") {
        return res.arrayBuffer();
      }
      if (type === "blob") {
        return res.blob();
      }
      if (type === "json") {
        return res.json();
      }
      if (type === "stream") {
        return res.body;
      }
      await discardBody(res);
      throw new BlobsInternalError(res);
    });
  }
  async getMetadata(key, options = {}) {
    return withSpan(options?.span, "blobs.getMetadata", async (span) => {
      span?.setAttributes({
        "blobs.store": this.name,
        "blobs.key": key,
        "blobs.method": "HEAD",
        "blobs.consistency": options.consistency
      });
      const res = await this.client.makeRequest({
        consistency: options.consistency,
        key,
        method: "head",
        storeName: this.name
      });
      span?.setAttributes({
        "blobs.response.status": res.status
      });
      if (res.status === 404) {
        return null;
      }
      if (res.status !== 200 && res.status !== 304) {
        throw new BlobsInternalError(res);
      }
      const etag = res?.headers.get("etag") ?? void 0;
      const metadata = getMetadataFromResponse(res);
      const result = {
        etag,
        metadata
      };
      return result;
    });
  }
  async getWithMetadata(key, options) {
    return withSpan(options?.span, "blobs.getWithMetadata", async (span) => {
      const { consistency, etag: requestETag, type } = options ?? {};
      const headers = requestETag ? { "if-none-match": requestETag } : void 0;
      span?.setAttributes({
        "blobs.store": this.name,
        "blobs.key": key,
        "blobs.method": "GET",
        "blobs.consistency": options?.consistency,
        "blobs.type": type,
        "blobs.request.etag": requestETag
      });
      const res = await this.client.makeRequest({
        consistency,
        headers,
        key,
        method: "get",
        storeName: this.name
      });
      const responseETag = res?.headers.get("etag") ?? void 0;
      span?.setAttributes({
        "blobs.response.body.size": res.headers.get("content-length") ?? void 0,
        "blobs.response.etag": responseETag,
        "blobs.response.status": res.status
      });
      if (res.status === 404) {
        await discardBody(res);
        return null;
      }
      if (res.status !== 200 && res.status !== 304) {
        await discardBody(res);
        throw new BlobsInternalError(res);
      }
      const metadata = getMetadataFromResponse(res);
      const result = {
        etag: responseETag,
        metadata
      };
      if (res.status === 304 && requestETag) {
        return { data: null, ...result };
      }
      if (type === void 0 || type === "text") {
        return { data: await res.text(), ...result };
      }
      if (type === "arrayBuffer") {
        return { data: await res.arrayBuffer(), ...result };
      }
      if (type === "blob") {
        return { data: await res.blob(), ...result };
      }
      if (type === "json") {
        return { data: await res.json(), ...result };
      }
      if (type === "stream") {
        return { data: res.body, ...result };
      }
      await discardBody(res);
      throw new Error(`Invalid 'type' property: ${type}. Expected: arrayBuffer, blob, json, stream, or text.`);
    });
  }
  list(options = {}) {
    return withSpan(options.span, "blobs.list", (span) => {
      span?.setAttributes({
        "blobs.store": this.name,
        "blobs.method": "GET",
        "blobs.list.paginate": options.paginate ?? false
      });
      const iterator = this.getListIterator(options);
      if (options.paginate) {
        return iterator;
      }
      return collectIterator(iterator).then(
        (items) => items.reduce(
          (acc, item) => ({
            blobs: [...acc.blobs, ...item.blobs],
            directories: [...acc.directories, ...item.directories]
          }),
          { blobs: [], directories: [] }
        )
      );
    });
  }
  async set(key, data, options = {}) {
    return withSpan(options.span, "blobs.set", async (span) => {
      span?.setAttributes({
        "blobs.store": this.name,
        "blobs.key": key,
        "blobs.method": "PUT",
        "blobs.data.size": typeof data == "string" ? data.length : data instanceof Blob ? data.size : data.byteLength,
        "blobs.data.type": typeof data == "string" ? "string" : data instanceof Blob ? "blob" : "arrayBuffer",
        "blobs.atomic": Boolean(options.onlyIfMatch ?? options.onlyIfNew)
      });
      _Store.validateKey(key);
      const conditions = _Store.getConditions(options);
      const res = await this.client.makeRequest({
        conditions,
        body: data,
        key,
        metadata: options.metadata,
        method: "put",
        storeName: this.name
      });
      const etag = res.headers.get("etag") ?? "";
      span?.setAttributes({
        "blobs.response.etag": etag,
        "blobs.response.status": res.status
      });
      if (conditions) {
        if (res.status === STATUS_PRE_CONDITION_FAILED || res.status === STATUS_CONFLICT) {
          await discardBody(res);
          return { modified: false };
        }
        if (res.ok) {
          await discardBody(res);
          return { etag, modified: true };
        }
        throw await createBlobsInternalError(res, {
          edgeAccess: this.client.edgeAccess,
          method: "put",
          storeName: this.name
        });
      }
      if (res.status === STATUS_OK) {
        await discardBody(res);
        return {
          etag,
          modified: true
        };
      }
      throw await createBlobsInternalError(res, {
        edgeAccess: this.client.edgeAccess,
        method: "put",
        storeName: this.name
      });
    });
  }
  async setJSON(key, data, options = {}) {
    return withSpan(options.span, "blobs.setJSON", async (span) => {
      span?.setAttributes({
        "blobs.store": this.name,
        "blobs.key": key,
        "blobs.method": "PUT",
        "blobs.data.type": "json",
        "blobs.atomic": Boolean(options.onlyIfMatch ?? options.onlyIfNew)
      });
      _Store.validateKey(key);
      const conditions = _Store.getConditions(options);
      const payload = JSON.stringify(data);
      const headers = {
        "content-type": "application/json"
      };
      const res = await this.client.makeRequest({
        conditions,
        body: payload,
        headers,
        key,
        metadata: options.metadata,
        method: "put",
        storeName: this.name
      });
      const etag = res.headers.get("etag") ?? "";
      span?.setAttributes({
        "blobs.response.etag": etag,
        "blobs.response.status": res.status
      });
      if (conditions) {
        if (res.status === STATUS_PRE_CONDITION_FAILED || res.status === STATUS_CONFLICT) {
          await discardBody(res);
          return { modified: false };
        }
        if (res.ok) {
          await discardBody(res);
          return { etag, modified: true };
        }
        throw await createBlobsInternalError(res, {
          edgeAccess: this.client.edgeAccess,
          method: "put",
          storeName: this.name
        });
      }
      if (res.status === STATUS_OK) {
        await discardBody(res);
        return {
          etag,
          modified: true
        };
      }
      throw await createBlobsInternalError(res, {
        edgeAccess: this.client.edgeAccess,
        method: "put",
        storeName: this.name
      });
    });
  }
  static formatListResultBlob(result) {
    if (!result.key) {
      return null;
    }
    return {
      etag: result.etag,
      key: result.key
    };
  }
  static getConditions(options) {
    if ("onlyIfMatch" in options && "onlyIfNew" in options) {
      throw new Error(
        `The 'onlyIfMatch' and 'onlyIfNew' options are mutually exclusive. Using 'onlyIfMatch' will make the write succeed only if there is an entry for the key with the given content, while 'onlyIfNew' will make the write succeed only if there is no entry for the key.`
      );
    }
    if ("onlyIfMatch" in options && options.onlyIfMatch) {
      if (typeof options.onlyIfMatch !== "string") {
        throw new Error(`The 'onlyIfMatch' property expects a string representing an ETag.`);
      }
      return {
        onlyIfMatch: options.onlyIfMatch
      };
    }
    if ("onlyIfNew" in options && options.onlyIfNew) {
      if (typeof options.onlyIfNew !== "boolean") {
        throw new Error(
          `The 'onlyIfNew' property expects a boolean indicating whether the write should fail if an entry for the key already exists.`
        );
      }
      return {
        onlyIfNew: true
      };
    }
  }
  static validateKey(key) {
    if (key === "") {
      throw new Error("Blob key must not be empty.");
    }
    if (key.startsWith("/") || key.startsWith("%2F")) {
      throw new Error("Blob key must not start with forward slash (/).");
    }
    if (new TextEncoder().encode(key).length > 600) {
      throw new Error(
        "Blob key must be a sequence of Unicode characters whose UTF-8 encoding is at most 600 bytes long."
      );
    }
  }
  static validateDeployID(deployID) {
    if (!/^\w{1,24}$/.test(deployID)) {
      throw new Error(`'${deployID}' is not a valid Netlify deploy ID.`);
    }
  }
  static validateStoreName(name) {
    if (name.includes("/") || name.includes("%2F")) {
      throw new Error("Store name must not contain forward slashes (/).");
    }
    if (new TextEncoder().encode(name).length > 64) {
      throw new Error(
        "Store name must be a sequence of Unicode characters whose UTF-8 encoding is at most 64 bytes long."
      );
    }
  }
  getListIterator(options) {
    const { client, name: storeName } = this;
    const parameters = {};
    if (options?.prefix) {
      parameters.prefix = options.prefix;
    }
    if (options?.directories) {
      parameters.directories = "true";
    }
    return {
      [Symbol.asyncIterator]() {
        let currentCursor = null;
        let done = false;
        return {
          async next() {
            return withSpan(options?.span, "blobs.list.next", async (span) => {
              span?.setAttributes({
                "blobs.store": storeName,
                "blobs.method": "GET",
                "blobs.list.paginate": options?.paginate ?? false,
                "blobs.list.done": done,
                "blobs.list.cursor": currentCursor ?? void 0
              });
              if (done) {
                return { done: true, value: void 0 };
              }
              const nextParameters = { ...parameters };
              if (currentCursor !== null) {
                nextParameters.cursor = currentCursor;
              }
              const res = await client.makeRequest({
                method: "get",
                parameters: nextParameters,
                storeName
              });
              span?.setAttributes({
                "blobs.response.status": res.status
              });
              let blobs = [];
              let directories = [];
              if (![200, 204, 404].includes(res.status)) {
                await discardBody(res);
                throw new BlobsInternalError(res);
              }
              if (res.status === 404) {
                await discardBody(res);
                done = true;
              } else {
                const page = await res.json();
                if (page.next_cursor) {
                  currentCursor = page.next_cursor;
                } else {
                  done = true;
                }
                blobs = (page.blobs ?? []).map(_Store.formatListResultBlob).filter(Boolean);
                directories = page.directories ?? [];
              }
              return {
                done: false,
                value: {
                  blobs,
                  directories
                }
              };
            });
          }
        };
      }
    };
  }
};
var getDeployStoreRegion = (clientOptions, context) => {
  if (clientOptions.region) {
    return clientOptions.region;
  }
  if (clientOptions.edgeURL || clientOptions.uncachedEdgeURL) {
    if (!context.primaryRegion) {
      throw new Error(
        "When accessing a deploy store, the Netlify Blobs client needs to be configured with a region, and one was not found in the environment. To manually set the region, set the `region` property in the store options. If you are using the Netlify CLI, you may have an outdated version; run `npm install -g netlify-cli@latest` to update and try again."
      );
    }
    return context.primaryRegion;
  }
  return REGION_AUTO;
};
var getStore = (input, options) => {
  if (typeof input === "string") {
    const contextOverride = options?.siteID && options?.token ? { siteID: options?.siteID, token: options?.token } : void 0;
    const clientOptions = getClientOptions(options ?? {}, contextOverride);
    const client = new Client(clientOptions);
    return new Store({ client, name: input });
  }
  if (typeof input?.name === "string") {
    const { name } = input;
    const contextOverride = input?.siteID && input?.token ? { siteID: input?.siteID, token: input?.token } : void 0;
    const clientOptions = getClientOptions(input, contextOverride);
    if (!name) {
      throw new MissingBlobsEnvironmentError(["name"]);
    }
    const client = new Client(clientOptions);
    return new Store({ client, name });
  }
  if (typeof input?.deployID === "string") {
    const context = getEnvironmentContext();
    const clientOptions = getClientOptions(input, context);
    const { deployID } = input;
    if (!deployID) {
      throw new MissingBlobsEnvironmentError(["deployID"]);
    }
    clientOptions.region = getDeployStoreRegion(clientOptions, context);
    const client = new Client(clientOptions);
    return new Store({ client, deployID });
  }
  throw new Error(
    "The `getStore` method requires the name of the store as a string or as the `name` property of an options object"
  );
};

// api.src.mjs
var J = (o, c = 200) => new Response(JSON.stringify(o), { status: c, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
var enc = encodeURIComponent;
var tkOf = (m) => m.set.session + "|" + m.set.term;
var skey = (k, c, s) => `sc/${enc(k)}/${enc(c)}/${enc(String(s).toLowerCase())}`;
var chunk = async (arr, fn, n = 12) => {
  const out = [];
  for (let i = 0; i < arr.length; i += n) out.push(...await Promise.all(arr.slice(i, i + n).map(fn)));
  return out;
};
var allowedOf = (t) => String(t.s || "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);
var clsOf = (t) => String(t.cl || "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);
var can = (t, c, s) => allowedOf(t).includes(String(s).toLowerCase()) || clsOf(t).includes(String(c).toLowerCase());
var okMeta = (m) => m && m.set && m.set.session != null && m.set.term != null && m.cls && Array.isArray(m.pupils) && Array.isArray(m.grades);
var clean = (a) => (Array.isArray(a) ? a.slice(0, 3) : []).concat(["", "", ""]).slice(0, 3).map((x) => x === "" || x == null ? "" : typeof x === "string" && isNaN(parseFloat(x)) ? String(x).slice(0, 6) : Number(x) || 0);
var api_src_default = async (req) => {
  if (req.method !== "POST") return J({ error: "POST only" }, 405);
  const rawTxt = await req.text();
  let b;
  try {
    b = JSON.parse(rawTxt);
  } catch {
    return J({ error: "Bad request" }, 400);
  }
  const code = String(b.code || "");
  const PS = getStore("platform");
  const crypto = await import("node:crypto");
  const sha = (s) => crypto.createHash("sha256").update(s).digest("hex");
  const loadReg = async () => {
    const r = (await PS.get("schools", { type: "json" })) || {};
    if (!r.default) r.default = { name: "Terre d'Or School", legacy: true, status: "active", exp: "", aiLimit: 100000, created: Date.now() };
    return r;
  };
  const ym = () => new Date().toISOString().slice(0, 7);
  const SK = process.env.PAYSTACK_SECRET_KEY || "";
  /* Adds the paid time to the school once Paystack confirms the payment. Safe to call twice. */
  const credit = async (ref) => {
    const rec = await PS.get("pay/" + ref, { type: "json" });
    if (!rec) return { ok: false, error: "Unknown payment" };
    const reg0 = await loadReg(), s = Object.hasOwn(reg0, rec.sid) ? reg0[rec.sid] : null;
    if (!s) return { ok: false, error: "School not found" };
    if ((s.paid || []).some((p) => p.r === ref)) return { ok: true, exp: s.exp, already: true };
    let d = null;
    try {
      const r = await fetch("https://api.paystack.co/transaction/verify/" + encodeURIComponent(ref), { headers: { Authorization: "Bearer " + SK } });
      d = ((await r.json()) || {}).data;
    } catch {}
    if (!d || d.status !== "success") return { ok: false, pending: true };
    if (d.currency !== "NGN" || Number(d.amount) !== rec.amount) return { ok: false, error: "Payment amount did not match" };
    const base = Math.max(Date.now(), s.exp ? Date.parse(s.exp) : 0);
    s.exp = new Date(base + rec.days * 864e5).toISOString().slice(0, 10);
    s.paid = (s.paid || []).concat([{ r: ref, at: Date.now(), amt: rec.amount / 100, plan: rec.plan }]).slice(-50);
    await PS.setJSON("schools", reg0);
    return { ok: true, exp: s.exp };
  };
  /* Paystack webhook (signed) */
  const psig = req.headers.get("x-paystack-signature");
  if (psig) {
    if (!SK || crypto.createHmac("sha512", SK).update(rawTxt).digest("hex") !== psig) return J({ error: "Bad signature" }, 401);
    if (b.event === "charge.success" && b.data && b.data.reference) await credit(String(b.data.reference));
    return J({ ok: true });
  }
  /* ---- backup download (chunked so large schools work) ---- */
  const bkOp = async (st, sid0, s) => {
    if (b.op === "keys") {
      const keys = (await st.list()).blobs.map((x) => x.key).filter((k) => !k.startsWith("lesson/"));
      return J({ keys, name: s.name, sid: sid0 });
    }
    const items = {}, miss = [];
    let size = 0;
    for (const k of (Array.isArray(b.keys) ? b.keys : []).slice(0, 40)) {
      const v = await st.get(String(k), { type: "text" });
      if (v == null) { miss.push(k); continue; }
      items[k] = v;
      size += v.length;
      if (size > 3000000) break;
    }
    return J({ items, miss });
  };
  /* public business details used on the Privacy Policy and Terms pages */
  if (b.a === "biz_info") return J((await PS.get("biz", { type: "json" })) || {});
  /* ---- owner (platform) actions: create and manage schools ---- */
  if (String(b.a || "").startsWith("sa_")) {
    const O = process.env.OWNER_CODE || "";
    if (O.length < 8) return J({ error: "Server not set up: add OWNER_CODE (8+ characters) in Netlify and redeploy" }, 500);
    if (code !== O) {
      await new Promise((r) => setTimeout(r, 600));
      return J({ error: "Wrong owner code" }, 401);
    }
    const reg = await loadReg();
    const S2 = (v, n) => String(v == null ? "" : v).trim().slice(0, n);
    const newCode = () => Array.from(crypto.randomBytes(8), (x) => "ABCDEFGHJKMNPQRSTUVWXYZ23456789"[x % 31]).join("");
    if (b.a === "sa_list") {
      const out = [];
      for (const [sid, s] of Object.entries(reg)) {
        const u = (await PS.get("usage/" + sid + "/" + ym(), { type: "json" })) || { n: 0 };
        const us = (await PS.get("usage/" + sid + "/sms-" + ym(), { type: "json" })) || { n: 0 };
        out.push({ sid, name: s.name, smsLimit: s.smsLimit == null ? (s.legacy ? 1000 : 0) : s.smsLimit, smsUsed: us.n, status: s.status, exp: s.exp || "", aiLimit: s.aiLimit, aiUsed: u.n, legacy: !!s.legacy, created: s.created, note: s.note || "", price: s.price || 0, claim: s.claim || null, lastPaid: (s.paid || []).slice(-1)[0] || null });
      }
      return J({ schools: out, bank: (await PS.get("bank", { type: "json" })) || {}, biz: (await PS.get("biz", { type: "json" })) || {} });
    }
    if (b.a === "sa_biz") {
      const k = b.biz || {};
      await PS.setJSON("biz", { name: S2(k.name, 80), email: S2(k.email, 100), phone: S2(k.phone, 40), address: S2(k.address, 160) });
      return J({ ok: true });
    }
    if (b.a === "sa_bk") {
      const sid5 = String(b.sid || ""), s = Object.hasOwn(reg, sid5) ? reg[sid5] : null;
      if (!s) return J({ error: "School not found" }, 404);
      return bkOp(s.legacy ? getStore("school-results") : getStore("sch-" + sid5), sid5, s);
    }
    if (b.a === "sa_delete") {
      const sid4 = String(b.sid || ""), s = Object.hasOwn(reg, sid4) ? reg[sid4] : null;
      if (!s) return J({ error: "School not found" }, 404);
      if (s.legacy) return J({ error: "The original school cannot be deleted here" }, 400);
      if (String(b.confirm || "").trim().toLowerCase() !== String(s.name).trim().toLowerCase()) return J({ error: "The name you typed does not match" }, 400);
      const st4 = getStore("sch-" + sid4);
      const all = (await st4.list()).blobs;
      await chunk(all, (x) => st4.delete(x.key));
      const us = (await PS.list({ prefix: "usage/" + sid4 + "/" })).blobs;
      await chunk(us, (x) => PS.delete(x.key));
      const py = (await PS.list({ prefix: "pay/sm-" + sid4 + "-" })).blobs;
      await chunk(py, async (x) => {
        const r0 = await PS.get(x.key, { type: "json" });
        if (r0 && r0.sid === sid4) await PS.delete(x.key);
      });
      delete reg[sid4];
      await PS.setJSON("schools", reg);
      return J({ ok: true, removed: all.length });
    }
    if (b.a === "sa_bank") {
      const k = b.bank || {};
      await PS.setJSON("bank", { name: S2(k.name, 60), no: S2(k.no, 20).replace(/\D/g, ""), acct: S2(k.acct, 80) });
      return J({ ok: true });
    }
    if (b.a === "sa_claim") {
      const sid2 = String(b.sid || ""), s = Object.hasOwn(reg, sid2) ? reg[sid2] : null;
      if (!s || !s.claim) return J({ error: "No payment claim for this school" }, 404);
      if (b.ok) {
        const base = Math.max(Date.now(), s.exp ? Date.parse(s.exp) : 0);
        s.exp = new Date(base + s.claim.days * 864e5).toISOString().slice(0, 10);
        s.paid = (s.paid || []).concat([{ r: "bank-" + Date.now().toString(36), at: Date.now(), amt: s.claim.amount, plan: s.claim.plan }]).slice(-50);
      }
      delete s.claim;
      await PS.setJSON("schools", reg);
      return J({ ok: true, exp: s.exp });
    }
    if (b.a === "sa_create") {
      const name = S2(b.name, 80);
      if (!name) return J({ error: "Enter the school name" }, 400);
      let sid = String(b.sid || name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 26);
      if (!sid) sid = "school";
      if (sid.length < 3) sid += "-sch";
      if (Object.hasOwn(reg, sid)) {
        let i = 2;
        while (Object.hasOwn(reg, sid + i)) i++;
        sid += i;
      }
      const adm = newCode(), days = Math.min(3650, Math.max(1, Number(b.days) || 30));
      reg[sid] = { name, adm: sha(sid + ":" + adm), status: "active", exp: new Date(Date.now() + days * 864e5).toISOString().slice(0, 10), aiLimit: Math.max(0, Number(b.aiLimit) || 300), smsLimit: Math.max(0, Number(b.smsLimit) || 0), price: Math.max(0, Math.round(Number(b.price) || 0)), created: Date.now(), note: S2(b.note, 200) };
      await PS.setJSON("schools", reg);
      return J({ ok: true, sid, adminCode: adm });
    }
    if (b.a === "sa_update" || b.a === "sa_reset") {
      const sid = String(b.sid || ""), s = Object.hasOwn(reg, sid) ? reg[sid] : null;
      if (!s) return J({ error: "School not found" }, 404);
      if (b.a === "sa_reset") {
        if (s.legacy) return J({ error: "Change ADMIN_CODE in Netlify for this school" }, 400);
        const adm = newCode();
        s.adm = sha(sid + ":" + adm);
        await PS.setJSON("schools", reg);
        return J({ ok: true, adminCode: adm });
      }
      if (b.name != null) s.name = S2(b.name, 80) || s.name;
      if (["active", "suspended"].includes(b.status)) s.status = b.status;
      if (b.exp != null) s.exp = /^\d{4}-\d{2}-\d{2}$/.test(String(b.exp)) ? String(b.exp) : "";
      if (b.extendDays) {
        const base = Math.max(Date.now(), s.exp ? Date.parse(s.exp) : 0);
        s.exp = new Date(base + Number(b.extendDays) * 864e5).toISOString().slice(0, 10);
      }
      if (b.aiLimit != null) s.aiLimit = Math.max(0, Number(b.aiLimit) || 0);
      if (b.smsLimit != null) s.smsLimit = Math.max(0, Number(b.smsLimit) || 0);
      if (b.note != null) s.note = S2(b.note, 200);
      if (b.price != null) s.price = Math.max(0, Math.round(Number(b.price) || 0));
      await PS.setJSON("schools", reg);
      return J({ ok: true });
    }
    return J({ error: "Unknown owner action" }, 400);
  }
  /* ---- which school is this request for? ---- */
  const reg = await loadReg();
  const sid = String(b.s || "default").toLowerCase();
  const sc = /^[a-z0-9][a-z0-9-]{2,29}$/.test(sid) && Object.hasOwn(reg, sid) ? reg[sid] : null;
  if (!sc) return J({ error: "Unknown school. Check your school link or School ID" }, 404);
  let store, isAdmin;
  if (sc.legacy) {
    const A = process.env.ADMIN_CODE || "";
    if (A.length < 6) return J({ error: "Server not set up: add ADMIN_CODE (6+ characters) in Netlify and redeploy" }, 500);
    store = getStore("school-results");
    isAdmin = code === A;
  } else {
    store = getStore("sch-" + sid);
    isAdmin = !!code && sha(sid + ":" + code) === sc.adm;
  }
  /* ---- subscription: suspended = locked, expired = read only ---- */
  const READ = new Set(["login", "pull", "teacher_get", "get_imgs", "lp_list", "lesson_get", "lesson_put", "pay_info", "pay_init", "pay_check", "pay_claim", "bk", "sms_info", "att_pull"]);
  const expired = !!sc.exp && Date.now() > Date.parse(sc.exp) + 864e5;
  if (sc.status === "suspended") return J({ error: "This school account is suspended. Please contact support.", code: "suspended" }, 402);
  if (expired && !READ.has(b.a)) return J({ error: "Subscription expired. Please renew to keep saving changes.", code: "expired" }, 402);
  const meta = await store.get("meta", { type: "json" });
  const subDocs = meta && meta.cls ? (await chunk((await store.list({ prefix: "sub/" })).blobs, (x) => store.get(x.key, { type: "json" }))).filter(Boolean) : [];
  for (const d of subDocs) {
    const c = meta.cls[d.cls];
    if (!c) continue;
    c.subjects = c.subjects || [];
    for (const n of d.names || []) if (!c.subjects.some((x) => x.toLowerCase() === n.toLowerCase())) c.subjects.push(n);
  }
  const edDocs = meta && meta.cls ? (await chunk((await store.list({ prefix: "ed/" })).blobs, (x) => store.get(x.key, { type: "json" }))).filter(Boolean) : [];
  const pe = /* @__PURE__ */ new Map(), ce = [];
  for (const d of edDocs) {
    if (d.type === "p") pe.set(d.pid, d.f);
    else if (d.type === "c") ce.push(d);
  }
  const applyPe = (p) => pe.has(p.id) ? { ...p, ...pe.get(p.id) } : p;
  if (meta && Array.isArray(meta.pupils)) {
    meta.pupils = meta.pupils.map(applyPe);
    meta.cm = meta.cm || {};
    for (const d of ce) {
      const t = meta.cm[d.k] = meta.cm[d.k] || {}, c = t[d.pid] = t[d.pid] || {}, { sk, ...rest } = d.f;
      Object.assign(c, rest);
      if (sk) c.sk = { ...c.sk || {}, ...sk };
    }
  }
  const teacher = !isAdmin && meta && code ? (meta.tch || []).find((t) => t.c && String(t.c) === code) : null;
  const deny = async () => {
    await new Promise((r) => setTimeout(r, 600));
    return J({ error: "Wrong code" }, 401);
  };
  const noData = () => J({ error: "The admin has not uploaded the school data yet" }, 409);
  const loadAdded = async () => {
    const ks = (await store.list({ prefix: "pup/" })).blobs;
    return (await chunk(ks, (x) => store.get(x.key, { type: "json" }))).filter(Boolean);
  };
  const allPupils = async () => {
    const ad = await loadAdded(), ids = new Set(meta.pupils.map((p) => p.id));
    return meta.pupils.concat(ad.filter((p) => !ids.has(p.id)).map(applyPe));
  };
  switch (b.a) {
    case "edit_pupil": {
      if (!isAdmin && !teacher) return deny();
      if (!okMeta(meta)) return noData();
      const p = (await allPupils()).find((x) => x.id === String(b.pid || ""));
      if (!p) return J({ error: "Unknown pupil" }, 400);
      if (teacher && !clsOf(teacher).includes(p.cls.toLowerCase())) return J({ error: "Only the class teacher can edit this pupil" }, 403);
      const f = {}, inp = b.fields || {};
      for (const k of ["name", "reg", "wt", "ht"]) if (typeof inp[k] === "string") f[k] = inp[k].trim().slice(0, 80);
      if (typeof inp.sex === "string" && ["", "M", "F"].includes(inp.sex)) f.sex = inp.sex;
      if (typeof inp.dob === "string" && /^(\d{4}-\d{2}-\d{2})?$/.test(inp.dob)) f.dob = inp.dob;
      if ("name" in f && !f.name) delete f.name;
      if (!Object.keys(f).length) return J({ error: "Nothing to save" }, 400);
      const key = "ed/p/" + p.id, cur = await store.get(key, { type: "json" }) || { type: "p", pid: p.id, f: {} };
      cur.f = { ...cur.f, ...f };
      await store.setJSON(key, cur);
      return J({ ok: true });
    }
    case "edit_term": {
      if (!isAdmin && !teacher) return deny();
      if (!okMeta(meta)) return noData();
      const p = (await allPupils()).find((x) => x.id === String(b.pid || ""));
      if (!p) return J({ error: "Unknown pupil" }, 400);
      if (teacher && !clsOf(teacher).includes(p.cls.toLowerCase())) return J({ error: "Only the class teacher can edit this pupil" }, 403);
      const tk = tkOf(meta), f = {}, names = [...String(meta.set.skills || "").split(","), ...String(meta.set.psy || "").split(",")].map((x) => x.trim()).filter(Boolean);
      if (typeof b.t === "string") f.t = b.t.slice(0, 500);
      if (b.pr != null && /^\d{0,3}$/.test(String(b.pr))) f.pr = String(b.pr);
      if (b.sk && typeof b.sk === "object") {
        const sk2 = {};
        for (const [n, v] of Object.entries(b.sk)) if (names.includes(n) && ["", "1", "2", "3", "4", "5"].includes(String(v))) sk2[n] = String(v);
        if (Object.keys(sk2).length) f.sk = sk2;
      }
      if (!Object.keys(f).length) return J({ error: "Nothing to save" }, 400);
      const key = "ed/c/" + enc(tk) + "/" + p.id, cur = await store.get(key, { type: "json" }) || { type: "c", k: tk, pid: p.id, f: {} };
      const { sk, ...rest } = f;
      Object.assign(cur.f, rest);
      if (sk) cur.f.sk = { ...cur.f.sk || {}, ...sk };
      await store.setJSON(key, cur);
      return J({ ok: true });
    }
    case "add_subjects": {
      if (!isAdmin && !teacher) return deny();
      if (!okMeta(meta)) return noData();
      const c = String(b.cls || ""), cd = meta.cls[c];
      if (!cd) return J({ error: "Unknown class" }, 400);
      if (teacher && !clsOf(teacher).includes(c.toLowerCase())) return J({ error: "Only the class teacher can add subjects to this class" }, 403);
      const names = (Array.isArray(b.names) ? b.names : []).map((x) => String(x).trim().slice(0, 60)).filter(Boolean).slice(0, 30);
      if (!names.length) return J({ error: "Enter at least one subject" }, 400);
      const have = (cd.subjects || []).map((x) => x.toLowerCase()), add = [];
      let skipped = 0;
      for (const n of names) {
        if (have.includes(n.toLowerCase())) {
          skipped++;
          continue;
        }
        have.push(n.toLowerCase());
        add.push(n);
      }
      if (add.length) {
        const key = "sub/" + enc(c), cur = await store.get(key, { type: "json" }) || { cls: c, names: [] };
        cur.names = cur.names.concat(add);
        await store.setJSON(key, cur);
      }
      return J({ ok: true, added: add, skipped, subjects: (cd.subjects || []).concat(add) });
    }
    /* ---- automatic SMS alerts to parents (Termii). Messages are built here from approved templates; numbers come from the school's own pupil records. ---- */
    case "sms_info": {
      if (!isAdmin && !teacher) return deny();
      const lim = sc.smsLimit == null ? (sc.legacy ? 1000 : 0) : sc.smsLimit;
      const u = (await PS.get("usage/" + sid + "/sms-" + ym(), { type: "json" })) || { n: 0 };
      const ready = !!(process.env.TERMII_API_KEY && process.env.TERMII_SENDER_ID);
      return J({ enabled: ready && lim > 0 && !expired, left: Math.max(0, lim - u.n), limit: lim });
    }
    case "sms_send": {
      if (!isAdmin && !teacher) return deny();
      const KEY = process.env.TERMII_API_KEY || "", FROM = process.env.TERMII_SENDER_ID || "";
      if (!KEY || !FROM) return J({ error: "SMS alerts are not set up on the server yet", code: "nosms" }, 503);
      if (!okMeta(meta)) return noData();
      const lim = sc.smsLimit == null ? (sc.legacy ? 1000 : 0) : sc.smsLimit;
      const uk = "usage/" + sid + "/sms-" + ym(), u = (await PS.get(uk, { type: "json" })) || { n: 0 };
      const items = (Array.isArray(b.items) ? b.items : []).slice(0, 10);
      if (!items.length) return J({ error: "Nothing to send" }, 400);
      const ascii = (v, n) => String(v == null ? "" : v).replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\x20-\x7e]/g, "").trim().slice(0, n);
      const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      const pups = await allPupils();
      const school = ascii((meta.set && meta.set.school) || sc.name, 40);
      const ccIn = /^\d{1,3}$/.test(String(b.cc || "")) ? String(b.cc) : "234";
      const logKeys = {};
      const res = [];
      let sentNow = 0;
      for (const it of items) {
        const kind = String(it.kind || ""), pid = String(it.pid || ""), d = String(it.d || "");
        const hour = kind === "wait" ? "|" + Math.floor(Date.now() / 36e5) : "";
        const ref = d + "|" + pid + "|" + kind + hour;
        const r = { ref };
        res.push(r);
        if (!["in", "out", "wait"].includes(kind) || !/^\d{4}-\d{2}-\d{2}$/.test(d)) { r.st = "bad"; continue; }
        const p = pups.find((x) => String(x.id) === pid);
        if (!p) { r.st = "nopupil"; continue; }
        if (teacher && !clsOf(teacher).includes(String(p.cls || "").toLowerCase())) { r.st = "noaccess"; continue; }
        let to = String(p.ph || "").replace(/\D/g, "");
        if (to.startsWith("00")) to = to.slice(2);
        if (to.startsWith(ccIn + "0")) to = ccIn + to.slice(ccIn.length + 1);
        else if (to.startsWith("0")) to = ccIn + to.slice(1);
        else if (to.length === 10) to = ccIn + to;
        if (to.length < 11 || to.length > 15 || (ccIn === "234" && to.startsWith("234") && to.length !== 13)) { r.st = "nophone"; continue; }
        const lk = logKeys[d] || (logKeys[d] = (await store.get("sms/" + d, { type: "json" })) || { r: [] });
        if (lk.r.includes(ref)) { r.st = "dup"; continue; }
        if (u.n + sentNow >= lim) { r.st = "limit"; continue; }
        const nm = ascii(p.name, 40), cls = ascii(p.cls, 20), t = ascii(it.t, 12), cl = ascii(it.close, 12);
        const cur = ascii(it.cur, 4).replace(/^$/, "N"), money = (v) => cur + Math.round(Number(v) || 0).toLocaleString("en-US");
        const mins = Math.max(0, Math.round(Number(it.m) || 0)), fee = Math.max(0, Number(it.f) || 0);
        const dd = Number(d.slice(8)) + " " + MON[Number(d.slice(5, 7)) - 1] + " " + d.slice(0, 4);
        let text;
        if (kind === "in") text = `${school}: ${nm}${cls ? " (" + cls + ")" : ""} arrived safely and was signed in at ${t} on ${dd}.`;
        else if (kind === "out") text = fee > 0 ? `${school}: ${nm} was picked up at ${t}, ${mins} min after closing (${cl}). Late pickup fee: ${money(fee)}. Please pay at the school office. Thank you.` : `${school}: ${nm} was picked up at ${t} on ${dd}. Thank you.`;
        else text = `${school}: ${nm} is still at school. Closing time was ${cl}.${fee > 0 ? " Late fee so far: " + money(fee) + (Number(it.inc) > 0 ? ", rising by " + money(it.inc) + " every " + Math.round(Number(it.blk) || 30) + " min." : ".") : ""} Please come for ${nm} now.`;
        try {
          const rr = await fetch((process.env.TERMII_BASE || "https://api.ng.termii.com") + "/api/sms/send", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ to, from: FROM, sms: text, type: "plain", channel: process.env.TERMII_CHANNEL || "dnd", api_key: KEY }) });
          const j = await rr.json().catch(() => ({}));
          if (rr.ok && (j.code === "ok" || j.message_id)) { r.st = "sent"; sentNow++; lk.r.push(ref); }
          else { r.st = "fail"; r.err = ascii(j.message || "Provider refused the message", 80); }
        } catch (e) { r.st = "fail"; r.err = "Could not reach the SMS provider"; }
      }
      if (sentNow) {
        u.n += sentNow;
        await PS.setJSON(uk, u);
        for (const [d, lk] of Object.entries(logKeys)) await store.setJSON("sms/" + d, { r: lk.r.slice(-600) });
        const old = (await store.list({ prefix: "sms/" })).blobs.map((x) => x.key).sort().slice(0, -14);
        for (const k of old) await store.delete(k);
      }
      return J({ ok: true, results: res, left: Math.max(0, lim - u.n) });
    }
    /* ---- attendance & pickup sync: one document per date and class, newest change wins; unpaid late fees kept in a small ledger ---- */
    case "att_pull": {
      if (!isAdmin && !teacher) return deny();
      const d = String(b.d || "");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return J({ error: "Bad date" }, 400);
      const okc = (c) => isAdmin || (teacher && clsOf(teacher).includes(String(c || "").toLowerCase()));
      const docs = (await chunk((await store.list({ prefix: "att/" + d + "/" })).blobs, (x) => store.get(x.key, { type: "json" }))).filter((x) => x && okc(x.c));
      const recs = [];
      for (const dd of docs) for (const [key, rec] of Object.entries(dd.r || {})) recs.push({ c: dd.c, key, rec });
      const led = await store.get("attfee", { type: "json" }) || {};
      return J({ recs, fees: Object.values(led).filter((f) => okc(f.c)), now: Date.now() });
    }
    case "att_push": {
      if (!isAdmin && !teacher) return deny();
      const ops = (Array.isArray(b.ops) ? b.ops : []).slice(0, 60), now = Date.now();
      const S2 = (v, n) => String(v == null ? "" : v).slice(0, n);
      const num = (v) => (v != null && v !== "" && isFinite(v) ? Number(v) : undefined);
      const cleanRec = (r) => {
        const o = {};
        if (!r || typeof r !== "object") return o;
        if (typeof r.n === "string") o.n = r.n.slice(0, 60);
        if (typeof r.t === "string") o.t = r.t.slice(0, 12);
        for (const f of ["mn", "m", "f"]) { const v = num(r[f]); if (v !== undefined) o[f] = v; }
        if (r.p != null) o.p = Number(r.p) ? 1 : 0;
        if (r.a != null) o.a = Math.min(2, Math.max(0, Math.round(Number(r.a) || 0)));
        if (typeof r.e === "string") o.e = r.e.slice(0, 12);
        return o;
      };
      const groups = new Map(), res = ops.map(() => "ok");
      ops.forEach((o, i) => {
        const d = S2(o.d, 10), kind = o.kind, k = S2(o.k, 80), c = S2(o.c, 40);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !["in", "out"].includes(kind) || !k || !c) { res[i] = "bad"; return; }
        if (!(isAdmin || (teacher && clsOf(teacher).includes(c.toLowerCase())))) { res[i] = "noaccess"; return; }
        const gk = d + "/" + c.toLowerCase();
        if (!groups.has(gk)) groups.set(gk, { d, c, items: [] });
        groups.get(gk).items.push({ i, kind, k, rec: o.rec, merge: !!o.merge, ts: Math.min(num(o.ts) || now, now + 3e5) });
      });
      const led = await store.get("attfee", { type: "json" }) || {};
      let ledChanged = false;
      for (const [gk, g] of groups) {
        const dk = "att/" + g.d + "/" + enc(g.c.toLowerCase());
        const doc = await store.get(dk, { type: "json" }) || { c: g.c, r: {} };
        let ch = false;
        for (const it of g.items) {
          const key = it.kind + "|" + it.k, ex = doc.r[key];
          if (ex && ex.ts > it.ts) { res[it.i] = "stale"; continue; }
          let nr;
          if (it.rec === null) nr = { x: 1, ts: it.ts };
          else if (it.merge) { if (!ex || ex.x) { res[it.i] = "none"; continue; } nr = { ...ex, ...cleanRec(it.rec), ts: it.ts }; }
          else nr = { ...cleanRec(it.rec), ts: it.ts };
          doc.r[key] = nr; ch = true;
          if (it.kind === "out") {
            const lk = g.d + "|" + it.k;
            if (!nr.x && nr.f > 0 && !nr.p) { led[lk] = { d: g.d, k: it.k, n: nr.n || "", c: g.c, f: nr.f }; ledChanged = true; }
            else if (led[lk]) { delete led[lk]; ledChanged = true; }
          }
        }
        if (ch) await store.setJSON(dk, doc);
      }
      if (ledChanged) await store.setJSON("attfee", led);
      return J({ ok: true, res });
    }
    case "lesson_put": {
      if (!isAdmin && !teacher) return deny();
      const job = String(b.job || "");
      if (!/^[a-z0-9]{8,40}$/.test(job)) return J({ error: "Bad job" }, 400);
      const st = ["pending", "done", "error"].includes(b.status) ? b.status : "error";
      if (st === "pending") {
        const k = "usage/" + sid + "/" + ym(), u = (await PS.get(k, { type: "json" })) || { n: 0 };
        const lim = sc.aiLimit == null ? 300 : sc.aiLimit;
        const why = expired ? "Subscription expired. Please renew to use AI lesson plans." : u.n >= lim ? "Monthly AI limit reached for your school. Contact support to add more." : "";
        if (why) {
          await store.setJSON("lesson/" + job, { status: "error", plan: null, error: why, at: Date.now() });
          return J({ error: why }, 402);
        }
        u.n++;
        await PS.setJSON(k, u);
      }
      await store.setJSON("lesson/" + job, { status: st, plan: st === "done" ? b.plan || null : null, error: st === "error" ? String(b.error || "").slice(0, 300) : "", at: Date.now() });
      return J({ ok: true });
    }
    case "lesson_get": {
      if (!isAdmin && !teacher) return deny();
      const job = String(b.job || "");
      if (!/^[a-z0-9]{8,40}$/.test(job)) return J({ error: "Bad job" }, 400);
      const d = await store.get("lesson/" + job, { type: "json" });
      if (!d) return J({ status: "pending" });
      if (d.status !== "pending") await store.delete("lesson/" + job);
      return J({ status: d.status, plan: d.plan, error: d.error });
    }
    case "lp_save":
    case "lp_list":
    case "lp_review":
    case "lp_del": {
      if (!isAdmin && !teacher) return deny();
      const { createHash } = await import("node:crypto");
      const me = isAdmin ? "admin" : "t" + createHash("sha256").update(code).digest("hex").slice(0, 16);
      const S = (v, n) => String(v == null ? "" : v).slice(0, n);
      const ow = isAdmin && /^[A-Za-z0-9]{1,24}$/.test(String(b.own || "")) ? String(b.own) : me;
      if (b.a === "lp_list") {
        // A teacher only ever reads their own folder. The Head Teacher (admin) reads every folder.
        const all = (await chunk((await store.list({ prefix: isAdmin ? "lp/" : "lp/" + me + "/" })).blobs, (x) => store.get(x.key, { type: "json" }))).filter(Boolean);
        const since = Number(b.since) || 0;
        return J({ plans: all.filter((x) => (x.rev || 0) > since), ids: all.map((x) => x.id) });
      }
      const id = String((b.plan && b.plan.id) || b.id || "");
      if (!/^[a-z0-9]{4,40}$/.test(id)) return J({ error: "Bad plan id" }, 400);
      const key = "lp/" + ow + "/" + id, old = await store.get(key, { type: "json" });
      if (b.a === "lp_del") {
        if (old && !isAdmin && old.status === "approved") return J({ error: "Approved plans are locked" }, 403);
        if (old) await store.delete(key);
        return J({ ok: true });
      }
      if (b.a === "lp_review") {
        if (!isAdmin) return J({ error: "Only the Head Teacher can review plans" }, 403);
        if (!old) return J({ error: "Plan not found. Ask the teacher to sync it first" }, 404);
        const stt = ["draft", "pending", "approved"].includes(b.status) ? b.status : old.status, by = S(b.by, 80) || "Head Teacher", cm = S(b.comment, 800).trim(), sig = String(b.sig || "");
        const rec = { ...old, status: stt, rev: Date.now(), comments: (old.comments || []).slice(-29) };
        if (cm) rec.comments.push({ by, t: cm, at: Date.now(), st: stt });
        if (stt === "approved") rec.stamp = { by, at: Date.now(), sig: /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(sig) && sig.length < 60000 ? sig : "" };
        else delete rec.stamp;
        await store.setJSON(key, rec);
        return J({ ok: true, plan: rec });
      }
      const p = b.plan || {};
      if (old && old.status === "approved" && !isAdmin) return J({ error: "This plan is approved and locked", plan: old }, 409);
      if (teacher && !can(teacher, S(p.cls, 60), S(p.subject, 80))) return J({ error: "This class or subject is not assigned to you", plan: null }, 403);
      if (JSON.stringify(p.f || {}).length > 90000) return J({ error: "Plan is too large" }, 400);
      const stt = p.status === "pending" ? (old && old.status === "approved" ? "approved" : "pending") : (isAdmin && old ? old.status : "draft");
      const rec = { id, own: ow, owner: old ? old.owner : (teacher ? teacher.n || "Teacher" : "Admin"), cls: S(p.cls, 60), subject: S(p.subject, 80), topic: S(p.topic, 200), term: S(p.term, 20), week: S(p.week, 20), date: S(p.date, 10), dur: Math.min(180, Number(p.dur) || 40), pupils: S(p.pupils, 10), teacher: S(p.teacher, 80), f: p.f || {}, at: old ? old.at : Date.now(), rev: Date.now(), status: stt, comments: old ? old.comments || [] : [] };
      if (old && old.stamp && stt === "approved") rec.stamp = old.stamp;
      await store.setJSON(key, rec);
      return J({ ok: true, plan: rec });
    }
    case "pay_info":
    case "pay_init":
    case "pay_check":
    case "pay_claim": {
      if (!isAdmin) return deny();
      const price = Number(sc.price) || 0;
      const plans = [{ id: "term", label: "1 term (about 3 months)", days: 90, mult: 1 }, { id: "year", label: "Full year (3 terms)", days: 365, mult: 3 }].map((p) => ({ ...p, amount: price * p.mult }));
      if (b.a === "pay_info") {
        const bank = (await PS.get("bank", { type: "json" })) || {};
        return J({ name: sc.name, sid, exp: sc.exp || "", expired, price, plans, enabled: !!(SK && price > 0), transfer: !!(bank.no && bank.name && price > 0), bank, claim: sc.claim || null, last: (sc.paid || []).slice(-1)[0] || null });
      }
      if (b.a === "pay_claim") {
        const pl0 = plans.find((p) => p.id === b.plan);
        if (!pl0 || price <= 0) return J({ error: "Choose a plan" }, 400);
        const reg1 = await loadReg();
        reg1[sid].claim = { plan: pl0.id, days: pl0.days, amount: pl0.amount, sender: String(b.sender || "").trim().slice(0, 80), at: Date.now() };
        await PS.setJSON("schools", reg1);
        return J({ ok: true });
      }
      if (b.a === "pay_check") {
        const ref0 = String(b.ref || "");
        const rec = await PS.get("pay/" + ref0, { type: "json" });
        if (!rec || rec.sid !== sid) return J({ error: "Payment not found" }, 404);
        return J(await credit(ref0));
      }
      if (!SK || price <= 0) return J({ error: "Online payment is not set up for this school yet. Contact support." }, 400);
      const email = String(b.email || "").trim().slice(0, 120), pl = plans.find((p) => p.id === b.plan);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return J({ error: "Enter a valid email address" }, 400);
      if (!pl) return J({ error: "Choose a plan" }, 400);
      const ref = "sm-" + sid + "-" + Date.now().toString(36) + crypto.randomBytes(3).toString("hex"), amount = pl.amount * 100;
      let j = null;
      try {
        const r = await fetch("https://api.paystack.co/transaction/initialize", { method: "POST", headers: { Authorization: "Bearer " + SK, "Content-Type": "application/json" }, body: JSON.stringify({ email, amount, reference: ref, currency: "NGN", callback_url: new URL(req.url).origin + "/pay/", metadata: { sid, plan: pl.id } }) });
        j = await r.json();
      } catch {}
      if (!j || !j.status || !j.data) return J({ error: (j && j.message) || "Could not reach Paystack. Try again." }, 502);
      await PS.setJSON("pay/" + ref, { sid, plan: pl.id, days: pl.days, amount, at: Date.now() });
      return J({ url: j.data.authorization_url, access: j.data.access_code, ref });
    }
    case "bk": {
      if (!isAdmin) return deny();
      return bkOp(store, sid, sc);
    }
    case "login": {
      if (isAdmin) return J({ role: "admin", school: sc.name, exp: sc.exp || "" });
      if (teacher) return J({ role: "teacher", n: teacher.n || "Teacher", school: sc.name, exp: sc.exp || "" });
      return deny();
    }
    case "add_pupils": {
      if (!isAdmin && !teacher) return deny();
      if (!okMeta(meta)) return noData();
      const c = String(b.cls || ""), cd = meta.cls[c];
      if (!cd) return J({ error: "Unknown class" }, 400);
      if (teacher && !(cd.subjects || []).some((s) => can(teacher, c, s))) return J({ error: "You can't add pupils to this class" }, 403);
      const names = (Array.isArray(b.names) ? b.names : []).map((x) => String(x).trim().slice(0, 80)).filter(Boolean).slice(0, 100);
      if (!names.length) return J({ error: "Enter at least one name" }, 400);
      const have = new Set((await allPupils()).filter((p) => p.cls === c).map((p) => p.name.toLowerCase()));
      const added = [];
      let skipped = 0;
      for (const n of names) {
        if (have.has(n.toLowerCase())) {
          skipped++;
          continue;
        }
        have.add(n.toLowerCase());
        const p = { id: Math.random().toString(36).slice(2, 9), name: n, cls: c, ph: "" };
        await store.setJSON("pup/" + p.id, p);
        added.push({ id: p.id, name: p.name, cls: c });
      }
      return J({ ok: true, added, skipped });
    }
    case "teacher_get": {
      if (!teacher) return deny();
      if (!okMeta(meta)) return noData();
      const al = allowedOf(teacher), tk = tkOf(meta), cls = {}, pupils = [], ids = /* @__PURE__ */ new Set(), sc = { [tk]: {} };
      for (const [c, v] of Object.entries(meta.cls)) {
        const subs = (v.subjects || []).filter((s) => can(teacher, c, s));
        if (subs.length) cls[c] = { subjects: subs };
      }
      const clL = clsOf(teacher), fullIds = /* @__PURE__ */ new Set(), everyone = await allPupils();
      for (const p of everyone) if (cls[p.cls]) {
        const full = clL.includes(p.cls.toLowerCase());
        pupils.push(full ? { id: p.id, name: p.name, cls: p.cls, reg: p.reg || "", sex: p.sex || "", dob: p.dob || "", wt: p.wt || "", ht: p.ht || "" } : { id: p.id, name: p.name, cls: p.cls });
        ids.add(p.id);
        if (full) fullIds.add(p.id);
      }
      const jobs = [];
      for (const c of Object.keys(cls)) for (const s of cls[c].subjects) jobs.push([c, s]);
      const docs = await chunk(jobs, ([c, s]) => store.get(skey(tk, c, s), { type: "json" }));
      jobs.forEach(([c, s], i) => {
        const d = docs[i] && docs[i].d || {};
        for (const [pid, a] of Object.entries(d)) if (ids.has(pid)) {
          sc[tk][pid] = sc[tk][pid] || {};
          sc[tk][pid][s] = a;
        }
      });
      const cmT = (meta.cm || {})[tk] || {}, cm = { [tk]: {} };
      for (const id of fullIds) if (cmT[id]) cm[tk][id] = cmT[id];
      const lvl = {}, lv = (c) => (meta.cls[c] || {}).lvl || c, go = (meta.set.go || []).map((x) => String(x).toLowerCase());
      for (const L of [...new Set(Object.keys(cls).filter((c) => clL.includes(c.toLowerCase())).map(lv))]) {
        const sibs = Object.keys(meta.cls).filter((c) => lv(c) === L);
        if (sibs.length < 2) continue;
        const members = everyone.filter((p) => sibs.includes(p.cls)), jb = [];
        for (const c of sibs) for (const sb of meta.cls[c].subjects || []) if (!go.includes(sb.toLowerCase())) jb.push([c, sb]);
        const dd = await chunk(jb, ([c, sb]) => store.get(skey(tk, c, sb), { type: "json" })), acc = /* @__PURE__ */ new Map();
        dd.forEach((d) => {
          for (const [pid, a] of Object.entries(d && d.d || {})) {
            if (typeof a[0] === "string" && a[0] !== "" && isNaN(parseFloat(a[0]))) continue;
            if ((a[0] === "" || a[0] == null) && (a[2] === "" || a[2] == null)) continue;
            const e = acc.get(pid) || [0, 0];
            e[0] += (Number(a[0]) || 0) + (Number(a[1]) || 0) + (Number(a[2]) || 0);
            e[1]++;
            acc.set(pid, e);
          }
        });
        const R = [...acc.entries()].map(([pid, [T, n]]) => ({ pid, avg: T / n })).sort((x, y) => y.avg - x.avg);
        let r = 0, l = null;
        R.forEach((x, i) => {
          if (x.avg !== l) {
            r = i + 1;
            l = x.avg;
          }
          if (fullIds.has(x.pid)) lvl[x.pid] = { pos: r, of: members.length };
        });
      }
      const { adm, ...set } = meta.set;
      return J({ n: teacher.n || "Teacher", s: al, cl: clL, set, grades: meta.grades, cls, pupils, sc, cm, lvl });
    }
    case "put_cells": {
      if (!isAdmin && !teacher) return deny();
      if (!okMeta(meta)) return noData();
      const tk = tkOf(meta);
      const max = [+meta.set.c1, +meta.set.c2, +meta.set.ex];
      const pm = new Map((await allPupils()).map((p) => [p.id, p]));
      const groups = /* @__PURE__ */ new Map();
      let bad = 0;
      for (const c of (Array.isArray(b.cells) ? b.cells : []).slice(0, 3e3)) {
        const p = pm.get(c && c.pid), i = c && c.i;
        if (!p || ![0, 1, 2].includes(i)) {
          bad++;
          continue;
        }
        const sub = ((meta.cls[p.cls] || {}).subjects || []).find((s) => s.toLowerCase() === String(c.s).toLowerCase());
        if (!sub || teacher && (!can(teacher, p.cls, sub) || c.k !== tk)) {
          bad++;
          continue;
        }
        const isGo = (meta.set.go || []).some((x) => String(x).toLowerCase() === sub.toLowerCase());
        const letter = typeof c.v === "string" && c.v !== "" && isNaN(parseFloat(c.v));
        let v, reset = false;
        if (isGo || letter) {
          if (i !== 0) {
            bad++;
            continue;
          }
          if (c.v === "" || c.v == null) v = "";
          else {
            const g = (meta.grades || []).find((x) => String(x.g).toLowerCase() === String(c.v).trim().toLowerCase());
            if (!g) {
              bad++;
              continue;
            }
            v = String(g.g);
          }
          reset = true;
        } else v = c.v === "" || c.v == null ? "" : Math.min(max[i], Math.max(0, Number(c.v) || 0));
        const k = isAdmin ? String(c.k) : tk, gk = skey(k, p.cls, sub);
        if (!groups.has(gk)) groups.set(gk, { gk, k, cls: p.cls, s: sub, cells: [] });
        groups.get(gk).cells.push([p.id, i, v, reset]);
      }
      await chunk([...groups.values()], async (g) => {
        const cur = await store.get(g.gk, { type: "json" }) || { k: g.k, cls: g.cls, s: g.s, d: {} };
        for (const [pid, i, v, reset] of g.cells) {
          const a = cur.d[pid] = cur.d[pid] || ["", "", ""];
          if (reset) {
            a[0] = v;
            a[1] = "";
            a[2] = "";
          } else a[i] = v;
        }
        cur.s = g.s;
        await store.setJSON(g.gk, cur);
      });
      return J({ ok: true, rejected: bad });
    }
    case "pull": {
      if (!isAdmin) return deny();
      if (!okMeta(meta)) return J({ empty: true });
      const tk = tkOf(meta);
      const keys = (await store.list({ prefix: b.full ? "sc/" : `sc/${enc(tk)}/` })).blobs.map((x) => x.key);
      const docs = await chunk(keys, (k) => store.get(k, { type: "json" }));
      const sc = {};
      for (const d of docs) {
        if (!d || !((meta.cls[d.cls] || {}).subjects || []).includes(d.s)) continue;
        for (const [pid, a] of Object.entries(d.d || {})) {
          sc[d.k] = sc[d.k] || {};
          sc[d.k][pid] = sc[d.k][pid] || {};
          sc[d.k][pid][d.s] = a;
        }
      }
      const pids = new Set(meta.pupils.map((p) => p.id)), added = (await loadAdded()).filter((p) => !pids.has(p.id)).map(applyPe), peo = Object.fromEntries(pe);
      return J(b.full ? { sc, meta, added, pe: peo, ce } : { sc, added, pe: peo, ce, cls: Object.fromEntries(Object.entries(meta.cls).map(([k, v]) => [k, v.subjects || []])) });
    }
    case "put_img": {
      if (!isAdmin && !teacher) return deny();
      if (!okMeta(meta)) return noData();
      const pid = String(b.pid || ""), d = b.img;
      const p = (await allPupils()).find((x) => x.id === pid);
      if (!p) return J({ error: "Unknown pupil" }, 400);
      if (teacher && !((meta.cls[p.cls] || {}).subjects || []).some((s) => can(teacher, p.cls, s))) return J({ error: "You can't add photos for this pupil" }, 403);
      if (typeof d !== "string" || !d.startsWith("data:image/") || d.length > 25e4) return J({ error: "That photo is too large or not an image" }, 400);
      const t = Date.now();
      await store.setJSON("img/" + pid, { d, t });
      return J({ ok: true, t });
    }
    case "put_imgs": {
      if (!isAdmin) return deny();
      const im = b.imgs && typeof b.imgs === "object" ? b.imgs : {};
      let n = 0;
      const tt = {};
      await chunk(Object.entries(im).slice(0, 40), async ([pid, d]) => {
        if (!/^[\w-]{1,40}$/.test(pid)) return;
        if (!d) {
          await store.delete("img/" + pid);
          n++;
          return;
        }
        if (typeof d !== "string" || !d.startsWith("data:image/") || d.length > 25e4) return;
        const t = Date.now();
        await store.setJSON("img/" + pid, { d, t });
        tt[pid] = t;
        n++;
      });
      return J({ ok: true, n, t: tt });
    }
    case "get_imgs": {
      if (!isAdmin && !teacher) return deny();
      let allow = null;
      if (teacher) {
        if (!okMeta(meta)) return noData();
        const cl = clsOf(teacher);
        allow = new Set((await allPupils()).filter((p) => cl.includes(p.cls.toLowerCase())).map((p) => p.id));
      }
      const have = Array.isArray(b.have) ? Object.fromEntries(b.have.map((x) => [x, Infinity])) : b.have && typeof b.have === "object" ? b.have : {};
      const keys = (await store.list({ prefix: "img/" })).blobs.map((x) => x.key).filter((k) => !allow || allow.has(k.slice(4)));
      const docs = await chunk(keys, (k) => store.get(k, { type: "json" }));
      const imgs = {};
      keys.forEach((k, i) => {
        const id = k.slice(4), d = docs[i];
        if (d && d.d && !(id in have && (d.t || 0) <= have[id])) imgs[id] = { d: d.d, t: d.t || 0 };
      });
      return J({ imgs });
    }
    case "push_meta": {
      if (!isAdmin) return deny();
      if (!okMeta(b.meta)) return J({ error: "Bad data" }, 400);
      await store.setJSON("meta", b.meta);
      {
        const ids = new Set(b.meta.pupils.map((p) => p.id));
        await chunk((await loadAdded()).filter((p) => ids.has(p.id)), (p) => store.delete("pup/" + p.id));
      }
      await chunk(edDocs, async (d) => {
        let same = false;
        if (d.type === "p") {
          const mp = b.meta.pupils.find((p) => p.id === d.pid);
          same = !!mp && Object.entries(d.f).every(([k, v]) => (mp[k] || "") === v);
        } else {
          const c = ((b.meta.cm || {})[d.k] || {})[d.pid];
          same = !!c && Object.entries(d.f).every(([k, v]) => k === "sk" ? Object.entries(v).every(([n, r]) => String((c.sk || {})[n] ?? "") === String(r)) : String(c[k] ?? "") === String(v));
        }
        if (same) await store.delete(d.type === "p" ? "ed/p/" + d.pid : "ed/c/" + enc(d.k) + "/" + d.pid);
      });
      await chunk(subDocs, async (d) => {
        const have = ((b.meta.cls[d.cls] || {}).subjects || []).map((x) => x.toLowerCase()), key = "sub/" + enc(d.cls);
        const rest = (d.names || []).filter((n) => !have.includes(n.toLowerCase()));
        if (!b.meta.cls[d.cls] || !rest.length) await store.delete(key);
        else if (rest.length !== d.names.length) await store.setJSON(key, { cls: d.cls, names: rest });
      });
      return J({ ok: true });
    }
    case "push_all": {
      if (!isAdmin) return deny();
      const m = b.meta;
      if (!okMeta(m)) return J({ error: "Bad data" }, 400);
      const pm = new Map(m.pupils.map((p) => [p.id, p])), g = /* @__PURE__ */ new Map();
      for (const [k, t] of Object.entries(b.sc || {})) for (const [pid, o] of Object.entries(t || {})) {
        const p = pm.get(pid);
        if (!p) continue;
        for (const [s, a] of Object.entries(o || {})) {
          const sub = ((m.cls[p.cls] || {}).subjects || []).find((x) => x.toLowerCase() === s.toLowerCase());
          if (!sub) continue;
          const gk = skey(k, p.cls, sub);
          if (!g.has(gk)) g.set(gk, { k, cls: p.cls, s: sub, d: {} });
          g.get(gk).d[pid] = clean(a);
        }
      }
      const old = [...(await store.list({ prefix: "sc/" })).blobs, ...(await store.list({ prefix: "pup/" })).blobs, ...(await store.list({ prefix: "sub/" })).blobs, ...(await store.list({ prefix: "ed/" })).blobs];
      await chunk(old, (x) => store.delete(x.key));
      await store.setJSON("meta", m);
      await chunk([...g.entries()], ([gk, v]) => store.setJSON(gk, v));
      return J({ ok: true });
    }
    default:
      return J({ error: "Unknown action" }, 400);
  }
};
export {
  api_src_default as default
};
