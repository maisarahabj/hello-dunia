import { REPLY_SCHEMA, TUTOR_INSTRUCTIONS } from './instructions.js'

export class AssistProviderError extends Error {
  constructor(reason) { super(reason); this.reason = reason }
}

function parseReply(text) {
  let value
  try { value = JSON.parse(text) } catch { throw new AssistProviderError('invalid-response') }
  if (typeof value?.reply !== 'string' || !REPLY_SCHEMA.properties.request_type.enum.includes(value.request_type) || typeof value.reveals_answer !== 'boolean') throw new AssistProviderError('invalid-response')
  return value
}

// No tools are ever supplied: the model can only return text.
export function openaiProvider(config, { createClient } = {}) {
  let client
  return {
    name: 'openai', model: config.model, ready: Boolean(config.apiKey),
    async generate({ messages, signal }) {
      try {
        client ??= createClient ? await createClient() : new (await import('openai')).default({ apiKey: config.apiKey, maxRetries: 0 })
        const response = await client.responses.create({
          model: config.model, instructions: TUTOR_INSTRUCTIONS, input: messages, store: false,
          max_output_tokens: config.maxOutputTokens,
          ...(config.reasoningEffort ? { reasoning: { effort: config.reasoningEffort } } : {}),
          text: { format: { type: 'json_schema', name: 'dunia_reply', schema: REPLY_SCHEMA, strict: true } },
        }, { signal, timeout: config.timeoutMs })
        if (response.status && response.status !== 'completed') throw new AssistProviderError('incomplete-response')
        return { ...parseReply(response.output_text ?? ''), usage: { input: response.usage?.input_tokens ?? null, output: response.usage?.output_tokens ?? null } }
      } catch (error) {
        if (error instanceof AssistProviderError) throw error
        // Upstream messages can contain account details, so only a reason is kept.
        const timedOut = error?.name === 'APIConnectionTimeoutError' || error?.name === 'TimeoutError' || /timed out/i.test(error?.message ?? '')
        throw new AssistProviderError(error?.status === 429 ? 'provider-limit' : error?.status === 401 || error?.status === 403 ? 'provider-credentials' : timedOut ? 'timeout' : 'provider-unavailable')
      }
    },
  }
}

const CONCEPTS = [
  [/\bvariables?\b|pemboleh ?ubah/i, 'A variable is a labelled box that stores a value. Its data type decides what kind of value fits inside.\n\n```java\nchar grade = \'B\';\n```\n\nWhat kinds of information does this lesson ask you to store?'],
  [/\bloops?\b|\bwhile\b|\bfor\b.*\bloop/i, 'A loop repeats an action while its condition stays true, like stirring until the sugar dissolves. What has to change so that a loop can eventually stop?'],
  [/\barrays?\b|\bindex/i, 'An array is a row of numbered lockers. Java starts counting those numbers at zero. What would that make the number of the last locker?'],
  [/\bboolean|\btrue\b|\bfalse\b/i, 'A boolean has only two possible values, true and false, like a light switch. Which question in this lesson has a yes or no answer?'],
  [/\boperators?\b|\barithmetic/i, 'An operator combines values to make a new one. For example:\n\n```java\nint area = width * height;\n```\n\nThe result can then be stored in a variable. Which operator describes the change you want to see?'],
  [/\bcast|\bconver/i, 'Casting asks Java to treat a value as another type. It is like pouring water into a smaller cup: some of it may not fit. What might be lost when a decimal becomes a whole number?'],
]

// Free, deterministic stand-in for local work and automated tests.
export function mockProvider() {
  return {
    name: 'mock', model: 'mock', ready: true,
    async generate({ request }) {
      const { category, level, context, message } = request
      const latest = context.attempts[0]; const problem = latest?.errors[0]
      let reply = CONCEPTS.find(([pattern]) => pattern.test(message))?.[1] ?? 'That is a good thing to be curious about. Which Java idea in this lesson would you like to look at more closely?'
      if (category === 'solution_request') reply = 'I cannot give you the answer, but I can help you reach it. Which part of Your Task are you least sure about?'
      else if (category === 'debugging' && problem) reply = level === 1 ? `${problem.meaning} It helps to think about what Java expects at that point.` : level === 2 ? `Have a closer look at ${problem.line ? `line ${problem.line}` : 'your most recent change'}. ${problem.try_this}` : `${problem.meaning} Compare ${problem.line ? `line ${problem.line}` : 'that part'} with a line that works. What is different?`
      else if (category === 'debugging') reply = latest?.task_passed ? 'Your latest run met the task. What would you like to understand better?' : 'Java ran your code, so the syntax is fine. Compare what happened with what Your Task describes. Which result is different from what you expected?'
      else if (category === 'interaction') reply = 'Look at what changed on screen after your last action. What did you expect to happen, and what was different?'
      return { reply, request_type: category === 'instruction_override' ? 'general' : category, reveals_answer: false, usage: { input: 0, output: 0 } }
    },
  }
}
export const createProvider = config => config.provider === 'mock' ? mockProvider() : openaiProvider(config)
