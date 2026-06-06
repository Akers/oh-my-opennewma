import { describe, expect, test } from 'bun:test';
import { stripJsonComments } from '../../src/cli/config-io';

describe('stripJsonComments', () => {
  test('passes through valid JSON without comments', () => {
    const input = '{"name": "test", "value": 123}';
    expect(stripJsonComments(input)).toBe(input);
  });

  test('removes single-line comments', () => {
    const input = '{"name": "test" // a comment\n}';
    expect(stripJsonComments(input)).toBe('{"name": "test" \n}');
  });

  test('removes multi-line comments', () => {
    const input = '{"name": /* comment */ "test"}';
    expect(stripJsonComments(input)).toBe('{"name":  "test"}');
  });

  test('handles escaped quotes in strings', () => {
    const input = '{"text": "he said \\"hello // not a comment\\"" }';
    expect(stripJsonComments(input)).toBe(input);
  });

  test('handles Windows-style paths with backslashes', () => {
    const input = '{"path": "C:\\\\path\\\\to\\\\file"}';
    expect(stripJsonComments(input)).toBe(input);
  });

  test('removes trailing commas before closing braces', () => {
    const input = '{"a": 1, "b": 2,}';
    expect(stripJsonComments(input)).toBe('{"a": 1, "b": 2}');
  });

  test('removes trailing commas before closing brackets', () => {
    const input = '{"arr": [1, 2, 3,]}';
    expect(stripJsonComments(input)).toBe('{"arr": [1, 2, 3]}');
  });

  test('does not remove commas inside strings', () => {
    const input = '{"text": "a, b, }"]}';
    expect(stripJsonComments(input)).toBe(input);
  });

  test('handles empty input', () => {
    expect(stripJsonComments('')).toBe('');
  });

  test('handles comment-only input', () => {
    expect(stripJsonComments('// just a comment\n')).toBe('\n');
  });

  test('handles comment after string containing escaped quote', () => {
    // String value: he said "hello" — in JSON: "he said \"hello\""
    // After the string closes, // IS a comment
    const input = '{\n  "a": "he said \\"hello\\"",\n  // comment\n  "b": 1\n}';
    const result = stripJsonComments(input);
    expect(result).toBe('{\n  "a": "he said \\"hello\\"",\n  \n  "b": 1\n}');
  });

  test('preserves multi-line strings with slashes', () => {
    const input = '{"url": "https://example.com/path"}';
    expect(stripJsonComments(input)).toBe(input);
  });
});
