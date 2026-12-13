const { stringify, normalizeImage, normalizeAudio, generatedImageItems } = createValueHelpers()
function install(g, emit, definitions) {
    g.copy = copy
    g.toolSchema = name => {
        if (typeof name !== 'string' || !name) throw 'toolSchema expects a non-empty tool name'
        const tool = definitions.find(t => t.name === name || t.tool_name === name)
        if (!tool) return undefined
        return JSON.parse(JSON.stringify({inputSchema: tool.input_schema ?? null, outputSchema: tool.output_schema ?? null}))
    }
    const content = item => emit('C' + JSON.stringify(item))
    g.audio = value => content(normalizeAudio(value))
    g.generatedImage = value => generatedImageItems(value).forEach(content)
    g.image = (value, detail) => {
        const items = value?.content ?? value
        if (!Array.isArray(items)) return content(normalizeImage(items, detail))
        if (!items.length) throw 'image expects at least one image item in an array'
        for (const item of items.flat(Infinity)) content(normalizeImage(item, detail))
    }
    g.text = value => emit('T' + stringify(value))
    g.notify = value => {
        const message = stringify(value)
        if (!message.trim()) throw 'notify expects non-empty text'
        emit('N' + message)
    }
}
