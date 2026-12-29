import type { CargoType, Requirement, Vendor } from '../../shared/types';
import { CARGO_TYPES, VEHICLE_TYPE_LABEL } from '../../shared/types';
import type { FetchLike, SendResult } from './channels';
import { config, type AppConfig, type SarvamConfig } from './config';
import { parseQuoteReply } from './domain/parsing';
import type { Store } from './store';

/**
 * Sarvam AI Voice Agents (Samvaad) integration.
 *
 * The integration places one kind of call: a price enquiry to the single
 * authorized number (David Transportation by default). `isAllowedNumber` is a
 * hard allowlist that is checked before any HTTP request is made, so no request
 * shape, vendor record or caller can make this module dial another number.
 *
 * The call is placed through the Instant Outbound API; the agent's prompt lives
 * in the Sarvam dashboard. The requirement is passed as agent variables so the
 * agent can ask about the right lane, and the rate it extracts comes back either
 * as a final agent variable or in the call transcript on the webhook.
 */

export const SARVAM_VENDOR_NAME = 'David Transportation';
export const SARVAM_VENDOR_PHONE = '6385106931';
export const SARVAM_OUTBOUND_URL = 'https://apps.sarvam.ai/api/outbounds';

/** Digits with punctuation removed. */
export function digitsOnly(phone: string): string {
  return phone.replace(/[^0-9]/g, '');
}

/** Last ten digits, the part that identifies an Indian mobile number. */
export function phoneTail(phone: string): string {
  const digits = digitsOnly(phone);
  return digits.length > 10 ? digits.slice(-10) : digits;
}

/** Normalises a stored number to the E.164 form the Sarvam API expects. */
export function toE164(phone: string): string {
  const digits = digitsOnly(phone);
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `+91${digits.slice(1)}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  if (digits.length > 10) return `+${digits}`;
  return phone;
}

export function priceEnquiryNumber(cfg: AppConfig = config): string {
  return cfg.sarvam?.allowedNumber ?? SARVAM_VENDOR_PHONE;
}

/** True only for the one number this integration is allowed to call. */
export function isAllowedNumber(phone: string, cfg: AppConfig = config): boolean {
  const allowed = phoneTail(priceEnquiryNumber(cfg));
  const target = phoneTail(phone);
  return allowed.length > 0 && target.length > 0 && allowed === target;
}

const SARVAM_ENV_VARS = [
  'SARVAM_API_KEY',
  'SARVAM_ORG_ID',
  'SARVAM_WORKSPACE_ID',
  'SARVAM_APP_ID',
  'SARVAM_CONNECTION_ID',
  'SARVAM_AGENT_PHONE_NUMBER',
  'SARVAM_WEBHOOK_URL',
];

/** Environment variables still needed before a price enquiry call can run. */
export function missingSarvamSettings(): string[] {
  return SARVAM_ENV_VARS.filter((name) => {
    const value = process.env[name];
    return value === undefined || value.trim() === '';
  });
}

/** The script the agent follows, kept on the attempt for the audit trail. */
export function enquiryScript(req: Requirement): string {
  return (
    `Price enquiry for ${req.id}: a ${VEHICLE_TYPE_LABEL[req.vehicleType]} (${req.bodySizeFt} ft, ${req.axle} axle) ` +
    `is needed for ${req.weightT} tonnes of ${req.cargo} from ${req.origin} to ${req.destination}, loading ` +
    `${req.loadingDate} at ${req.loadingTime}. Ask the vendor for their best all-in rate in rupees, whether toll ` +
    `is included, and whether the vehicle is free on the loading date. Repeat the rate back for confirmation.`
  );
}

/** Input variables the Sarvam agent reads at the start of the call. */
export function agentVariables(req: Requirement, vendorName: string): Record<string, string> {
  return {
    call_purpose: 'price_enquiry',
    requirement_id: req.id,
    vendor_name: vendorName,
    origin: req.origin,
    destination: req.destination,
    cargo: req.cargo,
    weight_tonnes: String(req.weightT),
    vehicle_type: VEHICLE_TYPE_LABEL[req.vehicleType],
    body_size_ft: String(req.bodySizeFt),
    axle: req.axle,
    loading_date: req.loadingDate,
    loading_time: req.loadingTime,
    question: 'What is your best rate in rupees for this trip, and is toll included?',
  };
}

export interface SarvamCallRequest {
  /** destination number; refused unless it is the allowlisted number */
  to: string;
  requirementId: string;
  attemptId: string;
  script: string;
  requirement: Requirement;
  vendorName: string;
}

function withWebhookToken(url: string, token: string): string {
  if (!token) return url;
  try {
    const parsed = new URL(url);
    parsed.searchParams.set('token', token);
    return parsed.toString();
  } catch {
    return url;
  }
}

/**
 * Builds the Instant Outbound request. Pure, so tests can assert exactly what
 * would be sent and that the allowlist is part of the guard.
 */
export function sarvamCallPayload(
  request: SarvamCallRequest,
  cfg: NonNullable<AppConfig['sarvam']>,
  webhookToken = '',
): { url: string; init: RequestInit } {
  const metadata = { requirementId: request.requirementId, attemptId: request.attemptId };
  const webhookConfig = cfg.webhookUrl
    ? { url: withWebhookToken(cfg.webhookUrl, webhookToken), metadata }
    : null;

  return {
    url: `${SARVAM_OUTBOUND_URL}/v1/orgs/${encodeURIComponent(cfg.orgId)}/workspaces/${encodeURIComponent(
      cfg.workspaceId,
    )}/outbounds`,
    init: {
      method: 'POST',
      headers: { 'X-API-Key': cfg.apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        app_config: {
          app_id: cfg.appId,
          app_version: cfg.appVersion,
          connection_config: {
            connection_id: cfg.connectionId,
            agent_phone_number: toE164(cfg.agentPhoneNumber),
          },
          agent_variables: agentVariables(request.requirement, request.vendorName),
        },
        user_config: { user_phone_number: toE164(request.to) },
        ...(webhookConfig ? { webhook_config: webhookConfig } : {}),
      }),
    },
  };
}

export interface SarvamSendResult extends SendResult {
  provider: 'sarvam';
  /** Sarvam's attempt id, used to match the webhook callback */
  attemptId?: string;
}

/** Places the price enquiry call. Never dials outside the allowlist. */
export async function placeSarvamCall(
  request: SarvamCallRequest,
  cfg: AppConfig = config,
  fetchImpl: FetchLike = fetch,
): Promise<SarvamSendResult> {
  if (!cfg.sarvam) {
    return { ok: false, provider: 'sarvam', detail: `Sarvam AI is not configured (${missingSarvamSettings().join(', ')})` };
  }
  if (!isAllowedNumber(request.to, cfg)) {
    return {
      ok: false,
      provider: 'sarvam',
      detail: `Sarvam calls are restricted to ${priceEnquiryNumber(cfg)}; refused to dial ${request.to}`,
    };
  }

  const { url, init } = sarvamCallPayload(request, cfg.sarvam, cfg.webhookToken);
  try {
    const res = await fetchImpl(url, init);
    const body = await res.text();
    if (!res.ok) return { ok: false, provider: 'sarvam', detail: `Sarvam ${res.status}: ${body.slice(0, 200)}` };
    let attemptId: string | undefined;
    try {
      const parsed = JSON.parse(body) as { attempt_id?: unknown };
      if (typeof parsed.attempt_id === 'string') attemptId = parsed.attempt_id;
    } catch {
      // A 2xx without a JSON body is still a queued call; the webhook carries the outcome.
    }
    return {
      ok: true,
      provider: 'sarvam',
      attemptId,
      detail: `call queued with Sarvam Voice Agents for ${toE164(request.to)}`,
    };
  } catch (err) {
    return { ok: false, provider: 'sarvam', detail: err instanceof Error ? err.message : 'call failed' };
  }
}

/* --------------------------------------------------------------- webhook */

export type SarvamCallStatus = 'connected' | 'no_answer' | 'busy' | 'failed';

const CALL_STATUSES: SarvamCallStatus[] = ['connected', 'no_answer', 'busy', 'failed'];

export interface SarvamTranscriptTurn {
  role: string;
  enText: string;
}

export interface SarvamCallResult {
  attemptId: string | null;
  status: SarvamCallStatus;
  metadata: Record<string, string>;
  failureReason: string | null;
  variables: Record<string, unknown>;
  transcript: SarvamTranscriptTurn[];
  durationSec: number | null;
}

/**
 * Parses the payload Sarvam posts after every instant outbound attempt, whether
 * or not the call connected.
 */
export function parseSarvamWebhook(body: unknown): SarvamCallResult | null {
  if (!body || typeof body !== 'object') return null;
  const obj = body as Record<string, unknown>;

  const status = typeof obj.status === 'string' ? obj.status.toLowerCase() : '';
  if (!CALL_STATUSES.includes(status as SarvamCallStatus)) return null;

  const metadata: Record<string, string> = {};
  const webhookConfig = obj.webhook_config;
  if (webhookConfig && typeof webhookConfig === 'object') {
    const raw = (webhookConfig as Record<string, unknown>).metadata;
    if (raw && typeof raw === 'object') {
      for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
        if (typeof value === 'string') metadata[key] = value;
      }
    }
  }

  const variables: Record<string, unknown> = {};
  if (obj.final_agent_variables && typeof obj.final_agent_variables === 'object') {
    Object.assign(variables, obj.final_agent_variables as Record<string, unknown>);
  }

  const transcript: SarvamTranscriptTurn[] = [];
  if (Array.isArray(obj.interaction_transcript)) {
    for (const turn of obj.interaction_transcript) {
      if (!turn || typeof turn !== 'object') continue;
      const row = turn as Record<string, unknown>;
      transcript.push({
        role: typeof row.role === 'string' ? row.role : 'user',
        enText: typeof row.en_text === 'string' ? row.en_text : '',
      });
    }
  }

  return {
    attemptId: typeof obj.attempt_id === 'string' ? obj.attempt_id : null,
    status: status as SarvamCallStatus,
    metadata,
    failureReason: typeof obj.failure_reason === 'string' ? obj.failure_reason : null,
    variables,
    transcript,
    durationSec: typeof obj.duration === 'number' ? obj.duration : null,
  };
}

const RATE_VARIABLE_KEYS = ['quoted_rate', 'quote_rate', 'best_rate', 'final_rate', 'rate', 'price', 'amount'];

/** Reads a rate the agent extracted into an output variable, if any. */
export function rateFromAgentVariables(variables: Record<string, unknown>): number | null {
  for (const key of RATE_VARIABLE_KEYS) {
    const value = variables[key];
    if (value === undefined || value === null) continue;
    const parsed = parseQuoteReply(String(value));
    if (parsed.rate !== null) return parsed.rate;
  }
  for (const [key, value] of Object.entries(variables)) {
    if (!/rate|price|quote|amount/i.test(key)) continue;
    const parsed = parseQuoteReply(String(value));
    if (parsed.rate !== null) return parsed.rate;
  }
  return null;
}

/**
 * Turns a completed call into a reply the existing quote parser understands:
 * the rate extracted by the agent when present, otherwise the English transcript.
 */
export function sarvamReplyText(result: SarvamCallResult): string | null {
  const spoken = result.transcript
    .filter((turn) => turn.role === 'user')
    .map((turn) => turn.enText.trim())
    .filter((text) => text.length > 0)
    .join(' ');

  if (result.status !== 'connected') return null;

  const rate = rateFromAgentVariables(result.variables);
  if (rate === null) return spoken.length > 0 ? spoken : null;

  const tollExtra = /toll[^.;]*(extra|additional|separate)/i.test(spoken);
  const tollIncluded = /toll[^.;]*(included|inclusive)/i.test(spoken);
  return `Rs. ${rate.toLocaleString('en-IN')}${tollExtra ? ', toll extra' : tollIncluded ? ', toll included' : ''}`;
}

/* ----------------------------------------------------------------- vendor */

/**
 * Guarantees the price enquiry vendor exists in the working set, so an existing
 * database that predates this integration still gets David Transportation.
 */
export function ensureSarvamVendor(store: Store, cfg: AppConfig = config): Vendor {
  const number = priceEnquiryNumber(cfg);
  const allowed = phoneTail(number);

  const byNumber = store.vendors.find(
    (vendor) => phoneTail(vendor.phone) === allowed || phoneTail(vendor.whatsapp) === allowed,
  );
  if (byNumber) {
    byNumber.phone = number;
    byNumber.whatsapp = number;
    byNumber.active = true;
    byNumber.kycDone = true;
    return byNumber;
  }

  const byName = store.vendors.find((vendor) => vendor.name.trim().toLowerCase() === SARVAM_VENDOR_NAME.toLowerCase());
  if (byName) {
    byName.phone = number;
    byName.whatsapp = number;
    byName.active = true;
    byName.kycDone = true;
    return byName;
  }

  const origins = Array.from(new Set(store.rateCard.map((row) => row.origin))).slice(0, 3);
  const corridors = Array.from(new Set(store.rateCard.map((row) => row.destination)));
  const nextId = store.vendors.reduce((max, vendor) => Math.max(max, vendor.id), 0) + 1;

  const vendor: Vendor = {
    id: nextId,
    name: SARVAM_VENDOR_NAME,
    phone: number,
    whatsapp: number,
    origins: origins.length > 0 ? origins : ['Ambattur'],
    corridors: corridors.length > 0 ? corridors : ['Bengaluru', 'Coimbatore', 'Hosur'],
    vehicleTypes: ['open_truck', 'container'],
    bodySizes: [19, 22, 32],
    axles: ['single', 'multi'],
    maxCapacityT: 25,
    cargoTypes: CARGO_TYPES.slice() as CargoType[],
    fleetSize: 10,
    availableVehicles: 4,
    rating: 4.5,
    onTimePct: 92,
    avgRateVsMarketPct: -2,
    avgResponseMins: 6,
    preferredChannel: 'voice',
    paymentTermsDays: 30,
    kycDone: true,
    active: true,
  };
  store.vendors.push(vendor);
  return vendor;
}
