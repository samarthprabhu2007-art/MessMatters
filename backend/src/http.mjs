export class Problem extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

export function found(record) {
  if (record == null) throw new Problem(404, 'This record could not be found.')
  return record
}

export function valid(schema, input) {
  const result = schema.safeParse(input)
  if (!result.success)
    throw new Problem(400, result.error.issues[0]?.message ?? 'Check the submitted values.')
  return result.data
}

export async function jsonBody(request, limit = 32768) {
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers['content-type'] ?? '')) {
    throw new Problem(415, 'Send the request as JSON.')
  }
  if (Number(request.headers['content-length']) > limit) {
    request.resume()
    throw new Problem(413, 'The request is too large.')
  }
  const chunks = []
  let size = 0
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length
    if (size > limit) {
      request.resume()
      throw new Problem(413, 'The request is too large.')
    }
    chunks.push(chunk)
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw new Problem(400, 'Send valid JSON.')
  }
}

export function writeJson(response, status, value) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
  response.end(JSON.stringify(value))
}

export function route(method, path, access, handle) {
  return {
    method,
    path: new RegExp('^' + path.replaceAll(':id', '(?<id>[a-zA-Z0-9_-]{1,128})') + '$'),
    access,
    handle,
  }
}
