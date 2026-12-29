import assert from 'node:assert/strict';
import test from 'node:test';
import type { Requirement } from '../../shared/types';
import type { FetchLike } from './channels';
import type { AppConfig } from './config';
import {
  ensureSarvamVendor,
  isAllowedNumber,
  parseSarvamWebhook,
  placeSarvamCall,
  rateFromAgentVariables,
  SARVAM_VENDOR_NAME,
  SARVAM_VENDOR_PHONE,
  sarvamCallPayload,
  sarvamReplyText,
  toE164,
} from './sarvam';
import { applySarvamCallResult } from './simulation';
import { newStore } from './store';

function cfg(overrides: Partial<AppConfig> = {}): AppConfig {
  return {
    port: 4000,
    dbPath: '/tmp/x.db',
    sessionTtlDays: 7,
    webhookToken: 'tok',
    replyTimeoutMs: 1000,
    twilio: null,
    whatsapp: null,
    sarvam: {
      apiKey: 'sk-test',
      orgId: 'org-1',
      workspaceId: 'ws-1',
      appId: 'app-1',
      appVersion: 2,
      connectionId: 'conn-1',
      agentPhoneNumber: '+918041000000',
      webhookUrl: 'https://crm.example.com/api/webhooks/sarvam',
      allowedNumber: SARVAM_VENDOR_PHONE,
    },
    ...overrides,
  };
}

function requirement(overrides: Partial<Requirement> = {}): Requirement {
  return {
    id: 'REQ-1006',
    customerName: 'Sri Balaji Traders',
    origin: 'Ambattur',
    destination: 'Bengaluru',
    cargo: 'General',
    weightT: 9,
    vehicleType: 'open_truck',
    bodySizeFt: 22,
    axle: 'single',
    loadingDate: '2026-11-06',
    loadingTime: '08:00',
    notes: '',
    status: 'shortlisted',
    createdAt: '2026-11-04T00:00:00.000Z',
    rateCardRate: 34000,
    rateCardMatch: 'exact',
    rateCardNote: '',
    marginPct: null,
    l1QuoteId: null,
    ...overrides,
  };
}

const callRequest = {
  to: SARVAM_VENDOR_PHONE,
  requirementId: 'REQ-1006',
  attemptId: 'OA-1',
  script: 'Ask for the best rate',
  requirement: requirement(),
  vendorName: SARVAM_VENDOR_NAME,
};

test('only the allowlisted number can be dialled', async () => {
  assert.equal(isAllowedNumber('6385106931', cfg()), true);
  assert.equal(isAllowedNumber('+91 63851 06931', cfg()), true);
  assert.equal(isAllowedNumber('+91 98400 11223', cfg()), false);
  assert.equal(isAllowedNumber('', cfg()), false);

  let dialled = false;
  const fetchImpl: FetchLike = async () => {
    dialled = true;
    return { ok: true, status: 200, text: async () => '{"attempt_id":"a1"}' };
  };
  const refused = await placeSarvamCall({ ...callRequest, to: '+91 98400 11223' }, cfg(), fetchImpl);
  assert.equal(refused.ok, false);
  assert.ok(refused.detail.includes('restricted'));
  assert.equal(dialled, false, 'no request should be made for a number outside the allowlist');
});

test('the instant outbound payload targets the Sarvam API with the requirement variables', () => {
  const { url, init } = sarvamCallPayload(callRequest, cfg().sarvam!, 'tok');
  assert.equal(url, 'https://apps.sarvam.ai/api/outbounds/v1/orgs/org-1/workspaces/ws-1/outbounds');
  const headers = init.headers as Record<string, string>;
  assert.equal(headers['X-API-Key'], 'sk-test');

  const body = JSON.parse(String(init.body));
  assert.equal(body.user_config.user_phone_number, '+916385106931');
  assert.equal(body.app_config.app_id, 'app-1');
  assert.equal(body.app_config.app_version, 2);
  assert.equal(body.app_config.connection_config.connection_id, 'conn-1');
  assert.equal(body.app_config.connection_config.agent_phone_number, '+918041000000');
  assert.equal(body.app_config.agent_variables.origin, 'Ambattur');
  assert.equal(body.app_config.agent_variables.destination, 'Bengaluru');
  assert.equal(body.webhook_config.metadata.attemptId, 'OA-1');
  assert.equal(
    body.webhook_config.url,
    'https://crm.example.com/api/webhooks/sarvam?token=tok',
  );
});

test('placeSarvamCall reports the queued attempt id and provider errors', async () => {
  const okFetch: FetchLike = async () => ({ ok: true, status: 200, text: async () => '{"attempt_id":"a1"}' });
  const ok = await placeSarvamCall(callRequest, cfg(), okFetch);
  assert.equal(ok.ok, true);
  assert.equal(ok.provider, 'sarvam');
  assert.equal(ok.attemptId, 'a1');

  const failFetch: FetchLike = async () => ({ ok: false, status: 422, text: async () => 'bad app config' });
  const fail = await placeSarvamCall(callRequest, cfg(), failFetch);
  assert.equal(fail.ok, false);
  assert.ok(fail.detail.includes('422'));

  const noConfig = await placeSarvamCall(callRequest, cfg({ sarvam: null }), okFetch);
  assert.equal(noConfig.ok, false);
  assert.ok(noConfig.detail.includes('not configured'));
});

test('webhook payload yields the extracted rate or the English transcript', () => {
  const withVariable = parseSarvamWebhook({
    attempt_id: 'a1',
    status: 'connected',
    webhook_config: { url: 'https://x', metadata: { attemptId: 'OA-1', requirementId: 'REQ-1006' } },
    final_agent_variables: { quoted_rate: '38,500', toll_included: 'no' },
    interaction_transcript: [
      { role: 'agent', en_text: 'What is your best rate?' },
      { role: 'user', en_text: '38500, toll extra' },
    ],
  });
  assert.ok(withVariable);
  assert.equal(withVariable.status, 'connected');
  assert.equal(withVariable.metadata.attemptId, 'OA-1');
  assert.equal(rateFromAgentVariables(withVariable.variables), 38500);
  assert.equal(sarvamReplyText(withVariable), 'Rs. 38,500, toll extra');

  const fromTranscript = parseSarvamWebhook({
    attempt_id: 'a2',
    status: 'connected',
    final_agent_variables: { quoted_rate: 'not captured' },
    interaction_transcript: [{ role: 'user', en_text: '41,000 all inclusive' }],
  });
  assert.ok(fromTranscript);
  assert.equal(sarvamReplyText(fromTranscript), '41,000 all inclusive');

  const noAnswer = parseSarvamWebhook({
    attempt_id: 'a3',
    status: 'no_answer',
    interaction_transcript: null,
    final_agent_variables: null,
  });
  assert.ok(noAnswer);
  assert.equal(sarvamReplyText(noAnswer), null);

  assert.equal(parseSarvamWebhook({ hello: 'world' }), null);
  assert.equal(parseSarvamWebhook(null), null);
});

test('a connected call result becomes a quote and settles the requirement', () => {
  const store = newStore();
  const vendor = ensureSarvamVendor(store, cfg());
  const req = requirement({ status: 'outreach' });
  store.requirements.push(req);
  store.attempts.push({
    id: 'OA-99',
    requirementId: req.id,
    vendorId: vendor.id,
    vendorName: vendor.name,
    channel: 'voice',
    status: 'in_progress',
    outbound: 'Ask for the best rate',
    reply: null,
    startedAt: '2026-11-04T00:00:00.000Z',
    repliedAt: null,
    provider: 'sarvam',
    providerRef: 'a1',
  });

  const payload = {
    attempt_id: 'a1',
    status: 'connected',
    webhook_config: { url: 'https://x', metadata: { attemptId: 'OA-99', requirementId: req.id } },
    final_agent_variables: { quoted_rate: '38,500' },
    interaction_transcript: [
      { role: 'agent', en_text: 'What is your best rate?' },
      { role: 'user', en_text: '38500, toll extra' },
    ],
  };
  const outcome = applySarvamCallResult(store, payload);
  assert.equal(outcome.ok, true);
  assert.equal(outcome.requirementId, req.id);
  assert.equal(store.attempts[0]?.status, 'replied');
  assert.equal(store.attempts[0]?.reply, 'Rs. 38,500, toll extra');
  assert.equal(store.quotes.length, 1);
  assert.equal(store.quotes[0]?.rate, 38500);
  assert.equal(store.quotes[0]?.vendorName, SARVAM_VENDOR_NAME);
  assert.equal(req.status, 'quoted');

  // A retried webhook delivery must not duplicate the quote.
  const again = applySarvamCallResult(store, payload);
  assert.equal(again.ok, true);
  assert.equal(store.quotes.length, 1);
});

test('an unanswered call resolves the attempt as no_response', () => {
  const store = newStore();
  const vendor = ensureSarvamVendor(store, cfg());
  const req = requirement({ status: 'outreach' });
  store.requirements.push(req);
  store.attempts.push({
    id: 'OA-100',
    requirementId: req.id,
    vendorId: vendor.id,
    vendorName: vendor.name,
    channel: 'voice',
    status: 'in_progress',
    outbound: 'Ask for the best rate',
    reply: null,
    startedAt: '2026-11-04T00:00:00.000Z',
    repliedAt: null,
    provider: 'sarvam',
    providerRef: 'a2',
  });

  const outcome = applySarvamCallResult(store, {
    attempt_id: 'a2',
    status: 'no_answer',
    interaction_transcript: null,
    final_agent_variables: null,
  });
  assert.equal(outcome.ok, true);
  assert.equal(store.attempts[0]?.status, 'no_response');
  assert.equal(store.quotes.length, 0);
  assert.equal(applySarvamCallResult(store, { nope: true }).ok, false);
});

test('the price enquiry vendor is created once, with the allowed number', () => {
  const store = newStore();
  const vendor = ensureSarvamVendor(store, cfg());
  assert.equal(vendor.name, SARVAM_VENDOR_NAME);
  assert.equal(vendor.phone, SARVAM_VENDOR_PHONE);
  assert.equal(vendor.active, true);
  assert.equal(vendor.kycDone, true);
  assert.equal(store.vendors.length, 1);

  ensureSarvamVendor(store, cfg());
  assert.equal(store.vendors.length, 1, 'a second call must not duplicate the vendor');

  assert.equal(toE164('6385106931'), '+916385106931');
});
