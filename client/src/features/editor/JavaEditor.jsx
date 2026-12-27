import { useEffect, useRef } from 'react'
import * as monaco from 'monaco-editor/editor/editor.api.js'
import 'monaco-editor/languages/definitions/java/register.js'
import EditorWorker from 'monaco-editor/editor/editor.worker.js?worker'
import { mainBodyFromSource } from '../../../../shared/variablesContract.mjs'

self.MonacoEnvironment = { getWorker: () => new EditorWorker() }
monaco.editor.defineTheme('hello-dunia', {
  base: 'vs-dark', inherit: true,
  rules: [
    { token: 'keyword', foreground: 'FF7269' },
    { token: 'string', foreground: 'F7D995' },
    { token: 'number', foreground: '87D66C' },
  ],
  colors: { 'editor.background': '#333333', 'editorGutter.background': '#494949', 'editorLineNumber.foreground': '#EEEEEE', 'editorLineNumber.activeForeground': '#FFFFFF' },
})

export default function JavaEditor({ initialCode, editorRef, readOnly, onChange, onReady, onInvalid, diagnostics, controlledMain = false }) {
  const mount = useRef(null)
  const instance = useRef(null)
  const glyphs = useRef(null)
  const changeHandler = useRef(onChange)
  const invalidHandler = useRef(onInvalid)
  useEffect(() => { invalidHandler.current = onInvalid }, [onInvalid])
  useEffect(() => { changeHandler.current = onChange }, [onChange])
  useEffect(() => {
    const editor = monaco.editor.create(mount.current, {
      value: initialCode, language: 'java', theme: 'hello-dunia', automaticLayout: true,
      fontFamily: '"Ubuntu Mono", monospace', fontSize: 20, lineHeight: 29,
      minimap: { enabled: false }, scrollBeyondLastLine: false, padding: { top: 22, bottom: 16 },
      glyphMargin: true, lineNumbersMinChars: 3, lineDecorationsWidth: 18, folding: false, renderLineHighlight: 'none',
      tabSize: 4, insertSpaces: true, ariaLabel: 'Java code editor',
      contextmenu: false, dragAndDrop: false, dropIntoEditor: { enabled: false },
    })
    instance.current = editor
    glyphs.current = editor.createDecorationsCollection()
    editorRef.current = editor
    onReady(true)
    let previous = initialCode
    let restoring = false
    const subscription = editor.onDidChangeModelContent(() => {
      if (restoring) return
      const value = editor.getValue()
      if (controlledMain) {
        try { mainBodyFromSource(value) }
        catch (error) {
          restoring = true
          editor.getModel().setValue(previous)
          editor.setPosition({ lineNumber: 3, column: 9 })
          restoring = false
          invalidHandler.current?.(error.message)
          return
        }
      }
      previous = value
      invalidHandler.current?.('')
      changeHandler.current?.()
    })
    if (controlledMain) editor.setPosition({ lineNumber: 3, column: 9 })
    return () => {
      subscription.dispose()
      const model = editor.getModel()
      editor.dispose(); model?.dispose()
      instance.current = null
      editorRef.current = null
      onReady(false)
    }
  }, [initialCode, editorRef, onReady, controlledMain])
  useEffect(() => {
    const model = instance.current?.getModel()
    if (!model) return
    const located = (diagnostics ?? []).filter(item => item.line <= model.getLineCount())
    monaco.editor.setModelMarkers(model, 'hello-dunia', located.map(item => {
      const first = model.getLineFirstNonWhitespaceColumn(item.line) || 1
      const last = model.getLineMaxColumn(item.line)
      const word = item.column && model.getWordAtPosition({ lineNumber: item.line, column: Math.min(item.column, last) })
      // A position at the very end of a line has no character of its own.
      const start = !item.column ? first : word?.startColumn ?? Math.max(1, Math.min(item.column, last - 1))
      return { severity: item.severity === 'warning' ? monaco.MarkerSeverity.Warning : monaco.MarkerSeverity.Error, message: item.title ?? item.message, startLineNumber: item.line, endLineNumber: item.line, startColumn: start, endColumn: !item.column ? last : word?.endColumn ?? start + 1 }
    }))
    glyphs.current.set(located.map(item => ({ range: new monaco.Range(item.line, 1, item.line, 1), options: { glyphMarginClassName: item.severity === 'warning' ? 'java-warning-glyph' : 'java-error-glyph' } })))
  }, [diagnostics, initialCode, controlledMain])
  useEffect(() => { instance.current?.updateOptions({ readOnly }) }, [readOnly])
  return <div className="java-editor-mount" ref={mount} />
}
