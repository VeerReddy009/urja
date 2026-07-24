const axios = require("axios");
const setCookieParser = require("set-cookie-parser");

class UpstreamError extends Error {
    constructor(message, statusCode = 500, details = null) {
        super(message);
        this.name = "UpstreamError";
        this.statusCode = statusCode;
        this.details = details;
    }
}

class UrjaPortalClient {
    constructor() {
        this.baseUrl = (process.env.PORTAL_URL || "https://urja-ops.flockenergy.tech").replace(/\/$/, "");
        this.username = process.env.PORTAL_USERNAME;
        this.password = process.env.PORTAL_PASSWORD;
        this.sessionToken = null;
        this.loginInFlight = null;

        this.client = axios.create({
            baseURL: this.baseUrl,
            timeout: 15000,
            headers: {
                Accept: "application/json, text/html;q=0.9, */*;q=0.8"
            },
            validateStatus: () => true
        });
    }

    async login(credentials = {}) {
        const username = credentials.username || this.username;
        const password = credentials.password || this.password;

        if (!username || !password) {
            throw new UpstreamError("Portal credentials are not configured.", 500);
        }

        const attempts = [
            { type: "form", body: new URLSearchParams({ email: username, password }).toString() },
            { type: "form", body: new URLSearchParams({ username, password }).toString() },
            { type: "json", body: { email: username, password } },
            { type: "json", body: { username, password } },
            { type: "json", body: { identifier: username, password } }
        ];

        let lastIssue = null;

        for (const attempt of attempts) {
            try {
                const response = await this.client.post("/login", attempt.body, {
                    headers: {
                        "Content-Type": attempt.type === "form" ? "application/x-www-form-urlencoded" : "application/json",
                        Origin: this.baseUrl,
                        Referer: `${this.baseUrl}/login`
                    }
                });

                if (response.status >= 400) {
                    lastIssue = new UpstreamError(`Portal login failed with status ${response.status}.`, response.status, response.data);
                    continue;
                }

                const parsedCookies = setCookieParser.parse(response.headers["set-cookie"] || []);
                const sessionCookie = parsedCookies.find((cookie) => cookie.name === "__Secure-better-auth.session_token");

                if (!sessionCookie) {
                    lastIssue = new UpstreamError("Portal login succeeded but no session cookie was returned.", 502);
                    continue;
                }

                this.sessionToken = `${sessionCookie.name}=${sessionCookie.value}`;
                return {
                    authenticated: true,
                    cookieName: sessionCookie.name,
                    portalUrl: this.baseUrl
                };
            } catch (error) {
                lastIssue = new UpstreamError("Portal login request failed.", 502, error.message);
            }
        }

        throw lastIssue || new UpstreamError("Portal login failed.", 502);
    }

    async ensureSession() {
        if (this.sessionToken) {
            return this.sessionToken;
        }

        if (!this.loginInFlight) {
            this.loginInFlight = this.login().finally(() => {
                this.loginInFlight = null;
            });
        }

        await this.loginInFlight;
        return this.sessionToken;
    }

    async request(path, options = {}, retryOnAuthFailure = true) {
        await this.ensureSession();

        const response = await this.client.request({
            url: path,
            method: options.method || "GET",
            params: options.params,
            data: options.data,
            headers: {
                ...(options.headers || {}),
                Cookie: this.sessionToken
            }
        });

        if ((response.status === 401 || response.status === 403) && retryOnAuthFailure) {
            this.sessionToken = null;
            await this.login();
            return this.request(path, options, false);
        }

        if (response.status >= 400) {
            throw new UpstreamError(`Portal request failed for ${path}.`, response.status, response.data);
        }

        return response;
    }

    async requestJson(path, options = {}, retryOnAuthFailure = true) {
        const response = await this.request(path, options, retryOnAuthFailure);
        return response.data;
    }

    async requestHtml(path, options = {}, retryOnAuthFailure = true) {
        const response = await this.request(path, {
            ...options,
            headers: {
                Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
                ...(options.headers || {})
            }
        }, retryOnAuthFailure);

        return response.data;
    }

    parseMeterDetailHtml(html) {
        const nameplateSectionMatch = html.match(/<h2 class="mb-3 text-sm font-semibold text-slate-700">Nameplate<\/h2>\s*<dl[^>]*>([\s\S]*?)<\/dl>/);
        const details = {};

        if (nameplateSectionMatch) {
            const fieldRegex = /<div class="flex justify-between py-1\.5 text-sm"><dt class="text-slate-500">([^<]+)<\/dt> <dd class="font-medium text-slate-800">([^<]*)<\/dd><\/div>/g;
            for (const match of nameplateSectionMatch[1].matchAll(fieldRegex)) {
                details[match[1]] = match[2];
            }
        }

        const hierarchyNavMatch = html.match(/<nav class="mt-2 flex flex-wrap gap-1 text-(?:sm|xs) text-slate-500">([\s\S]*?)<\/nav>/);
        const hierarchy = [];

        if (hierarchyNavMatch) {
            const crumbValues = [...hierarchyNavMatch[1].matchAll(/<span(?: class="[^"]*")?>([^<]+)<\/span>/g)]
                .map((match) => match[1].trim())
                .filter((value) => value && value !== "›");

            for (const item of crumbValues) {
                const match = item.match(/^(.*)\s\(([^)]+)\)$/);
                if (match) {
                    hierarchy.push({ name: match[1], code: match[2] });
                } else {
                    hierarchy.push({ name: item, code: null });
                }
            }
        }

        return {
            meterId: details["Meter ID"] || null,
            serialNo: details["Serial No"] || null,
            make: details["Make"] || null,
            phaseType: details["Phase Type"] || null,
            installationStatus: details["Installation Status"] || null,
            installationType: details["Installation Type"] || null,
            hierarchy
        };
    }

    parseReadingTime(value) {
        if (!value) {
            return null;
        }

        const match = value.match(/^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2})$/);
        if (!match) {
            return null;
        }

        const [, day, month, year, hour, minute] = match;
        const timestamp = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute)));
        return Number.isNaN(timestamp.getTime()) ? null : timestamp;
    }

    getLatestReading(readings) {
        if (!Array.isArray(readings) || readings.length === 0) {
            return null;
        }

        const parsedReadings = readings
            .map((row) => ({
                ...row,
                timestampValue: this.parseReadingTime(row.timestamp)
            }))
            .filter((row) => row.timestampValue);

        if (parsedReadings.length === 0) {
            return null;
        }

        parsedReadings.sort((left, right) => left.timestampValue - right.timestampValue);
        const latest = parsedReadings[parsedReadings.length - 1];

        return {
            timestamp: latest.timestamp,
            kwh: latest.kwh,
            kvah: latest.kvah,
            voltR: latest.voltR
        };
    }

    async getMeters(page = 1, search = "") {
        const payload = await this.requestJson("/portal/meters/search", {
            params: {
                q: search,
                page
            }
        });

        const items = Array.isArray(payload.data) ? payload.data.map((meter) => ({
            meterId: meter.meterId,
            serialNo: meter.serialNo,
            make: meter.make,
            phaseType: meter.phaseType,
            installationStatus: meter.installStatus,
            dtCode: meter.dtCode
        })) : [];

        return {
            page: payload.page || page,
            pageSize: payload.pageSize || items.length,
            total: payload.total || items.length,
            totalPages: payload.pageSize ? Math.max(1, Math.ceil((payload.total || items.length) / payload.pageSize)) : 1,
            search,
            items
        };
    }

    async getMeterById(id) {
        const [html, locationPayload, consumptionPayload] = await Promise.all([
            this.requestHtml(`/meters/${encodeURIComponent(id)}`),
            this.requestJson(`/portal/meters/${encodeURIComponent(id)}/geo`),
            this.requestJson(`/portal/meters/${encodeURIComponent(id)}/energy`)
        ]);

        const detail = this.parseMeterDetailHtml(html);
        const location = locationPayload?.data || null;
        const readings = Array.isArray(consumptionPayload?.data) ? consumptionPayload.data : [];

        return {
            meterId: detail.meterId || id,
            serialNo: detail.serialNo,
            make: detail.make,
            phaseType: detail.phaseType,
            installationStatus: detail.installationStatus,
            installationType: detail.installationType,
            hierarchy: detail.hierarchy,
            location: location ? {
                latitude: location.latitude,
                longitude: location.longitude
            } : null,
            consumption: {
                latestReading: this.getLatestReading(readings),
                readings
            }
        };
    }

    async getTransformers(page = 1) {
        const payload = await this.requestJson("/portal/dts", {
            params: {
                page
            }
        });

        const items = Array.isArray(payload.data) ? payload.data.map((transformer) => ({
            code: transformer.code,
            name: transformer.name,
            feederCode: transformer.feederCode,
            capacityKva: transformer.capacityKva
        })) : [];

        return {
            page: payload.page || page,
            pageSize: payload.pageSize || items.length,
            total: payload.total || items.length,
            totalPages: payload.pageSize ? Math.max(1, Math.ceil((payload.total || items.length) / payload.pageSize)) : 1,
            items
        };
    }
}

const urjaPortal = new UrjaPortalClient();

module.exports = urjaPortal;
module.exports.UrjaPortalClient = UrjaPortalClient;
module.exports.UpstreamError = UpstreamError;