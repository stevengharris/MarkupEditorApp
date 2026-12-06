#!/usr/bin/env node
// Builds build/help/MarkupEditor.help from docs/help. See helpbook/src/cli.js for the options.
import { run } from './src/cli.js'

process.exitCode = run(process.argv.slice(2))
