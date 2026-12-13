import { expect, test } from 'vitest'
import { selectedTemplate, templates } from '../../src/domain/templates'

test.each(templates)('keeps the %s choice through navigation', name => {
  expect(selectedTemplate('?template=' + name)).toBe(name)
})

test('defaults to Column for missing and unknown choices', () => {
  expect(selectedTemplate('')).toBe('Column')
  expect(selectedTemplate('?template=unknown')).toBe('Column')
})
