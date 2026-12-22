// Some Linux distributions build Node without native TS stripping.
// These tests use the same TypeScript compiler as the Worker on those systems.
import { registerHooks } from 'node:module'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

if (!process.features.typescript) {
  registerHooks({
    load(url, context, nextLoad) {
      if (!url.endsWith('.ts')) return nextLoad(url, context)
      const { outputText } = ts.transpileModule(readFileSync(new URL(url), 'utf8'), {
        compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
      })
      return { shortCircuit: true, format: 'module', source: outputText }
    },
  })
}
