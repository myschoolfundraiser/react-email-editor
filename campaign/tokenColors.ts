// The text areas and CodeMirror decorate the delimiters only. Merge fields
// inside either branch keep their own color.
export const messageTokens = /\{\{(#if [^{}\r\n]*|else|\/if)\}\}|\{\{\s*\w+\s*\}\}|\{\w+\}/g;
