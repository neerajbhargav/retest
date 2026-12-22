// A stand-in for Claude.
//
// Claude Code talks to Claude over HTTP, through Anthropic's Messages API. This is a small server that speaks
// the same protocol, except that every reply is written in advance by the test. The same bug replays the same
// way every time, nothing leaves the machine and no tokens are spent.
//
// It also settles whose fault a bug is. The reply is known, so if something else ends up on disk or on the
// screen, Claude Code changed it.

import http from 'node:http';

// Every test puts this word in its prompt. Claude Code also sends small requests of its own, and this is how the
// server tells the conversation under test apart from those.
export const MARKER = 'RETEST';

// ---- What a reply can contain ---------------------------------------------------------------------------------

let idsGiven = 0;
const newId = (prefix) => `${prefix}_${(++idsGiven).toString(36).padStart(12, '0')}`;

export const say = (text) => ({ type: 'text', text });
export const think = (thinking) => ({ type: 'thinking', thinking });
export const useTool = (name, input) => ({ type: 'tool_use', id: newId('toolu'), name, input });

// ---- The server -----------------------------------------------------------------------------------------------

/**
 * Starts a fake Claude for one run. The scenario says how it behaves:
 *   replies          what Claude answers on each turn, e.g. [[say('Hi'), bash('ls')], [say('Done')]]
 *   subagent         { marker, replies }: the same for a subagent, recognised by a word in its prompt
 *   stopReason       the reason a reply gives for ending, when the usual one is wrong for the test
 *   sendInputWhole   send a tool's input in one piece instead of streaming it
 *   tokensUsed       how long Claude says the conversation has become, in tokens
 *   dropConnection   (turn, request) => true to hang up instead of answering
 *   failWith         (turn) => { status, type, message } to answer with an API error
 *   handleHttp       (request, response, body) => true when the test has answered the request itself
 */
export async function startFakeClaude(scenario) {
  const requests = [];
  const subagentRequests = [];

  const server = http.createServer(async (request, response) => {
    const body = await readBody(request);
    if (scenario.handleHttp?.(request, response, body)) return;

    const address = request.url.split('?')[0];
    if (address.endsWith('/v1/messages/count_tokens')) sendJson(response, 200, { input_tokens: 100 });
    else if (address.endsWith('/v1/messages')) answer(JSON.parse(body), response);
    else sendJson(response, 404, apiError('not_found_error', 'The fake Claude only knows the Messages API.'));
  });

  function answer(request, response) {
    const turn = turnsTaken(request);

    if (isAbout(request, MARKER)) {
      requests.push(request);
      if (scenario.dropConnection?.(turn, request)) return response.socket.destroy();
      const failure = scenario.failWith?.(turn);
      if (failure) return sendJson(response, failure.status, apiError(failure.type, failure.message));
      return sendReply(response, request, scenario.replies[turn] ?? [say('done')], scenario);
    }
    if (scenario.subagent && isAbout(request, scenario.subagent.marker)) {
      subagentRequests.push(request);
      return sendReply(response, request, scenario.subagent.replies[turn] ?? [say('done')], scenario);
    }
    // One of Claude Code's own small requests.
    return sendReply(response, request, [say('ok')], scenario);
  }

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return {
    port: server.address().port,
    requests,
    subagentRequests,
    close() {
      server.closeAllConnections();
      server.close();
    },
  };
}

/** Is this the conversation whose prompt contains this word? */
function isAbout(request, word) {
  const hasTools = request.tools?.length > 0;
  return hasTools && request.messages.some((message) => message.role === 'user' && textOf(message).includes(word));
}

/** How many times Claude has used a tool so far, which is also the number of the next reply. */
function turnsTaken(request) {
  const usedTool = (message) =>
    Array.isArray(message.content) && message.content.some((block) => block.type === 'tool_use');
  return request.messages.filter((message) => message.role === 'assistant' && usedTool(message)).length;
}

const textOf = ({ content }) =>
  typeof content === 'string' ? content : content.map((block) => block.text ?? '').join('\n');

// ---- Sending --------------------------------------------------------------------------------------------------

/** Sends a reply the way the real API does: as a stream of small events, or whole if streaming is off. */
function sendReply(response, request, reply, { stopReason, sendInputWhole, tokensUsed = 12 }) {
  const blocks = typeof reply === 'function' ? reply(request) : reply;
  const usesTool = blocks.some((block) => block.type === 'tool_use');
  const stop_reason = stopReason ?? (usesTool ? 'tool_use' : 'end_turn');
  const usage = {
    input_tokens: tokensUsed,
    cache_creation_input_tokens: 0,
    cache_read_input_tokens: 0,
    output_tokens: 24,
  };
  const message = { id: newId('msg'), type: 'message', role: 'assistant', model: request.model, stop_sequence: null };

  if (!request.stream) return sendJson(response, 200, { ...message, content: blocks, stop_reason, usage });

  response.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' });
  const send = (type, data) => response.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`);

  send('message_start', {
    message: { ...message, content: [], stop_reason: null, usage: { ...usage, output_tokens: 1 } },
  });
  blocks.forEach((block, index) => {
    const start = (content_block) => send('content_block_start', { index, content_block });
    const add = (delta) => send('content_block_delta', { index, delta });

    if (block.type === 'text') {
      start({ type: 'text', text: '' });
      add({ type: 'text_delta', text: block.text });
    }
    if (block.type === 'thinking') {
      start({ type: 'thinking', thinking: '', signature: '' });
      add({ type: 'thinking_delta', thinking: block.thinking });
      add({ type: 'signature_delta', signature: 'c2ln' });
    }
    if (block.type === 'tool_use') {
      const { id, name, input, rawInput } = block;
      start({ type: 'tool_use', id, name, input: sendInputWhole ? input : {} });
      if (!sendInputWhole) add({ type: 'input_json_delta', partial_json: rawInput ?? JSON.stringify(input) });
    }
    send('content_block_stop', { index });
  });
  send('message_delta', { delta: { stop_reason, stop_sequence: null }, usage: { output_tokens: 24 } });
  send('message_stop', {});
  response.end();
}

function sendJson(response, status, data) {
  response.writeHead(status, { 'content-type': 'application/json' });
  response.end(JSON.stringify(data));
}

const apiError = (type, message) => ({ type: 'error', error: { type, message } });

async function readBody(request) {
  const parts = [];
  for await (const part of request) parts.push(part);
  return Buffer.concat(parts).toString();
}
