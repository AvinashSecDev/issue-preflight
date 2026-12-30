#!/usr/bin/env node
import { readFile, writeFile } from 'node:fs/promises'
import { blank, scan, formatReport } from './docs/engine.js'
import { types } from './docs/templates.js'
const args = process.argv.slice(2)
if (!args.length || args.includes('--help')) {
  console.log('node cli.mjs report.json [--out report.md]')
  process.exit(0)
}
try {
  if (args.length !== 1 && !(args.length === 3 && args[1] === '--out')) throw Error()
  const input = JSON.parse(await readFile(args[0], 'utf8'))
  const fields = { ...blank(), ...input }
  if (
    !Object.hasOwn(types, fields.type) ||
    !['web', 'api', 'cli'].includes(fields.kind) ||
    !fields.summary.trim() ||
    Object.keys(blank()).some((k) => typeof fields[k] !== 'string')
  )
    throw Error()
  const terms = input.privateTerms ?? []
  if (!Array.isArray(terms) || terms.some((t) => typeof t !== 'string')) throw Error()
  const result = scan(fields, terms.join('\n'))
  const md = formatReport(result.out, 'md') + '\n'
  if (args[1] === '--out') await writeFile(args[2], md, { flag: 'wx' })
  else process.stdout.write(md)
  console.error(result.hidden + ' matches masked. Review the result before sharing.')
} catch {
  console.error('Check input and output filenames and JSON report fields. Output file must be new.')
  process.exitCode = 1
}
